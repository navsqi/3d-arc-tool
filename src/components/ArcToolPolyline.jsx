import React, { useState, useRef, useEffect, useCallback } from 'react';
import * as THREE from 'three';
import { useThree, useFrame } from '@react-three/fiber';

// Mode untuk setiap klik
export const DRAWING_MODE = {
    LINE: 'LINE', // Menggambar garis lurus
    ARC: 'ARC',   // Menggambar busur (P_Bulge, P_End)
};

// State untuk melacak tahapan dalam satu segmen Busur
const ARC_STATE = {
    IDLE: 0,
    P1_START: 1,    // Titik Awal segmen (Titik terakhir polyline)
    P2_BULGE: 2,    // Klik 1 di mode ARC: Titik Bulge (P_intermediate)
};

// -------------------------------------------------------------------
// FUNGSI HELPER MATEMATIKA (Tidak Berubah)
// -------------------------------------------------------------------

const getCircleCenterFrom3Points = (p1, p2, p3) => {
    // ... (Logika perhitungan pusat lingkaran yang sama)
    const v1 = new THREE.Vector2(p1.x, p1.y); 
    const v2 = new THREE.Vector2(p2.x, p2.y);
    const v3 = new THREE.Vector2(p3.x, p3.y);

    const m1 = v1.clone().add(v2).multiplyScalar(0.5); 
    const m2 = v2.clone().add(v3).multiplyScalar(0.5); 

    const dx1 = v2.x - v1.x;
    const dy1 = v2.y - v1.y;
    const slope1 = dx1 === 0 ? Infinity : -dx1 / dy1; 

    const dx2 = v3.x - v2.x;
    const dy2 = v3.y - v2.y;
    const slope2 = dx2 === 0 ? Infinity : -dx2 / dy2; 

    let cx, cy;
    
    if (Math.abs(slope1 - slope2) < 1e-6) { 
        return null; 
    }

    if (!isFinite(slope1)) { 
        cx = m1.x;
        cy = slope2 * (cx - m2.x) + m2.y;
    } else if (!isFinite(slope2)) { 
        cx = m2.x;
        cy = slope1 * (cx - m1.x) + m1.y;
    } else {
        cx = (m2.y - m1.y + slope1 * m1.x - slope2 * m2.x) / (slope1 - slope2);
        cy = slope1 * (cx - m1.x) + m1.y;
    }
    
    return new THREE.Vector3(cx, cy, 0); 
};

// -------------------------------------------------------------------
// KOMPONEN ARCTOOL POLYLINE
// -------------------------------------------------------------------

const ArcTool = ({ currentTool, setTool, closeShapeRef }) => {
    const { camera, gl } = useThree();
    
    const [points, setPoints] = useState([]); 
    const [segments, setSegments] = useState([]); // Menyimpan segmen yang sudah selesai
    const [activeShapes, setActiveShapes] = useState([]);
    
    const [arcState, setArcState] = useState(ARC_STATE.IDLE); // Melacak status klik di mode ARC
    const [arcTempBulge, setArcTempBulge] = useState(null); // Titik Bulge yang baru diklik
    const [cursorPoint, setCursorPoint] = useState(new THREE.Vector3()); 

    const raycastPlane = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));

    // Mendapatkan koordinat 3D (X, 0, Z) dari posisi mouse di bidang lantai (XZ)
    const get3DPoint = useCallback((clientX, clientY) => {
        const rect = gl.domElement.getBoundingClientRect();
        const mouse = new THREE.Vector2();
        
        mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((clientY - rect.top) / gl.domElement.clientHeight) * 2 + 1;
        
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, camera);
        
        const intersection = new THREE.Vector3();
        raycaster.ray.intersectPlane(raycastPlane.current, intersection);

        return new THREE.Vector3(
            Math.round(intersection.x * 100) / 100, 
            0, 
            Math.round(intersection.z * 100) / 100 
        ); 
    }, [camera, gl]);
    
    // Logika utama menambahkan segmen ke polyline
    const addSegment = useCallback((pStart, pEnd, pBulge) => {
        const type = pBulge ? 'ARC' : 'LINE';
        
        // Verifikasi ARC: Tambahkan segmen hanya jika valid
        let segmentToAdd = { type: 'LINE', pStart, pEnd };

        if (type === 'ARC' && pBulge) {
            const center2D = getCircleCenterFrom3Points(
                new THREE.Vector3(pStart.x, pStart.z, 0), 
                new THREE.Vector3(pEnd.x, pEnd.z, 0), 
                new THREE.Vector3(pBulge.x, pBulge.z, 0)
            );
            if (center2D) {
                segmentToAdd = { type: 'ARC', pStart, pEnd, pBulge };
            } else {
                console.warn("Arc Gagal: Titik segaris, menggunakan garis lurus.");
            }
        }
        
        setSegments(prev => [...prev, segmentToAdd]);
        setPoints(prev => [...prev, pEnd]);
        
        // Reset state Arc
        setArcState(ARC_STATE.P1_START);
        setArcTempBulge(null);
        setTool(DRAWING_MODE.LINE); // Selalu kembali ke mode LINE setelah segmen selesai
    }, [setTool]);


    // Penanganan Klik Mouse
    const handleClick = useCallback((event) => {
        if (event.target !== gl.domElement) return;

        const newPoint = get3DPoint(event.clientX, event.clientY);
        const lastPoint = points.length > 0 ? points[points.length - 1] : null;

        if (points.length === 0) {
            // KLIK PERTAMA POLYLINE
            setPoints([newPoint]);
            setArcState(ARC_STATE.P1_START); 
            setTool(DRAWING_MODE.LINE);
            return;
        }

        if (currentTool === DRAWING_MODE.LINE) {
            // KLIK MODE LINE: Tambahkan Titik Akhir
            addSegment(lastPoint, newPoint, null);

        } else if (currentTool === DRAWING_MODE.ARC) {
            
            if (arcState === ARC_STATE.P1_START) {
                // KLIK ARC (Langkah 1): Tetapkan Titik Bulge
                setArcTempBulge(newPoint);
                setArcState(ARC_STATE.P2_BULGE);
                
            } else if (arcState === ARC_STATE.P2_BULGE) {
                // KLIK ARC (Langkah 2): Tetapkan Titik Akhir
                const pBulge = arcTempBulge;
                addSegment(lastPoint, newPoint, pBulge);
                
                setArcState(ARC_STATE.P1_START); // Kembali ke state siap segmen baru
            }
        }
    }, [points, arcState, currentTool, arcTempBulge, get3DPoint, addSegment, setTool]);

    // Logika Penutup Bidang (Dipanggil dari tombol UI)
    const handleCloseShape = useCallback(() => {
        if (points.length < 3) return; // Butuh minimal 3 titik/segmen
        
        // Gunakan Path untuk menggabungkan semua segmen dan menutupnya
        const path = new THREE.Path();
        path.moveTo(segments[0].pStart.x, segments[0].pStart.z);

        segments.forEach(seg => {
            const pStart = seg.pStart;
            const pEnd = seg.pEnd;

            if (seg.type === 'LINE') {
                path.lineTo(pEnd.x, pEnd.z);
            } else if (seg.type === 'ARC' && seg.pBulge) {
                const pBulge = seg.pBulge;
                // ... (Logika Busur disalin dari createClosedShape Arc Tool Anda)
                const center2D = getCircleCenterFrom3Points(
                    new THREE.Vector3(pStart.x, pStart.z, 0), 
                    new THREE.Vector3(pEnd.x, pEnd.z, 0), 
                    new THREE.Vector3(pBulge.x, pBulge.z, 0)
                );

                if (center2D) {
                    const cx = center2D.x; const cz = center2D.y;
                    const radius = Math.sqrt(Math.pow(pStart.x - cx, 2) + Math.pow(pStart.z - cz, 2));
                    const startAngle = Math.atan2(pStart.z - cz, pStart.x - cx);
                    const endAngle = Math.atan2(pEnd.z - cz, pEnd.x - cx);
                    const orientation = (pEnd.x - pStart.x) * (pBulge.z - pStart.z) - (pEnd.z - pStart.z) * (pBulge.x - pStart.x);
                    const clockwise = orientation > 0;
                    path.absarc(cx, cz, radius, startAngle, endAngle, clockwise);
                }
            }
        });

        // Hubungkan titik akhir polyline ke titik awal untuk menutup shape
        path.closePath();

        const shape = new THREE.Shape(path.curves);
        const geometry = new THREE.ShapeGeometry(shape);
        geometry.rotateX(Math.PI / 2); 

        setActiveShapes(prev => [...prev, geometry]);
        
        // Reset Polyline
        setPoints([]);
        setSegments([]);
        setArcState(ARC_STATE.IDLE);
        setArcTempBulge(null);
        setTool(DRAWING_MODE.LINE);
    }, [points, segments, setTool]);

    // Export handleCloseShape ke ref untuk tombol UI
    useEffect(() => {
        if (closeShapeRef.current) {
            closeShapeRef.current.publicCloseShape = handleCloseShape;
        }
    }, [handleCloseShape, closeShapeRef]);

    // Update kursor setiap frame
    useFrame(({ raycaster }) => {
        const intersection = new THREE.Vector3();
        raycaster.ray.intersectPlane(raycastPlane.current, intersection);
        intersection.y = 0; 
        setCursorPoint(intersection);
    });

    // Event Listener
    useEffect(() => {
        window.addEventListener('click', handleClick);
        return () => window.removeEventListener('click', handleClick);
    }, [handleClick]);


    // Logika Render Preview
    const renderPreview = () => {
        if (points.length === 0) return null;

        const currentCursor = cursorPoint;
        const previews = [];
        const lastPoint = points[points.length - 1];

        // 1. Render Segmen yang Sudah Selesai (Yellow/Red)
        segments.forEach((seg, index) => {
             const color = seg.type === 'ARC' ? 'red' : 'yellow';
             const lineGeometry = new THREE.BufferGeometry().setFromPoints([seg.pStart, seg.pEnd]);
             previews.push(<line key={`seg_${index}`} geometry={lineGeometry}><lineBasicMaterial color={color} linewidth={3} /></line>);
        });

        // 2. Render Segmen Aktif (Lime/Blue)
        const isArcActive = currentTool === DRAWING_MODE.ARC;
        
        if (currentTool === DRAWING_MODE.LINE || (isArcActive && arcState === ARC_STATE.P1_START)) {
            // Preview: Garis lurus LastPoint ke Kursor (saat menggambar LINE atau menunggu P_Bulge)
            const color = currentTool === DRAWING_MODE.LINE ? 'lime' : 'blue';
            const lineGeometry = new THREE.BufferGeometry().setFromPoints([lastPoint, currentCursor]);
            previews.push(<line key="active_line" geometry={lineGeometry}><lineBasicMaterial color={color} linewidth={3} /></line>);

        } else if (isArcActive && arcState === ARC_STATE.P2_BULGE && arcTempBulge) {
            // Preview: Busur Dinamis dari LastPoint melalui ArcTempBulge ke Kursor
            
            const pBulge = arcTempBulge;
            
            // Logika Busur (P_Start, P_End Sementara, P_Bulge)
            const center2D = getCircleCenterFrom3Points(
                new THREE.Vector3(lastPoint.x, lastPoint.z, 0),       // P_Start
                new THREE.Vector3(currentCursor.x, currentCursor.z, 0), // P_End Sementara
                new THREE.Vector3(pBulge.x, pBulge.z, 0)            // P_Bulge
            );

            if (center2D) {
                const cx = center2D.x; const cz = center2D.y;
                const radius = Math.sqrt(Math.pow(lastPoint.x - cx, 2) + Math.pow(lastPoint.z - cz, 2));
                const startAngle = Math.atan2(lastPoint.z - cz, lastPoint.x - cx);
                const endAngle = Math.atan2(currentCursor.z - cz, currentCursor.x - cx);
                const orientation = (currentCursor.x - lastPoint.x) * (pBulge.z - lastPoint.z) - (currentCursor.z - lastPoint.z) * (pBulge.x - lastPoint.x);
                const clockwise = orientation > 0;
                
                const curve = new THREE.ArcCurve(cx, cz, radius, startAngle, endAngle, clockwise);
                const arcPoints = curve.getPoints(50); 
                const arcGeometry = new THREE.BufferGeometry().setFromPoints(arcPoints.map(v => new THREE.Vector3(v.x, 0, v.y)));
                
                previews.push(<line key="active_arc_curve" geometry={arcGeometry}><lineBasicMaterial color="lime" linewidth={3} /></line>);
            } else {
                 // Fallback
                const lineGeometry = new THREE.BufferGeometry().setFromPoints([lastPoint, currentCursor]);
                previews.push(<line key="arc_fallback_line" geometry={lineGeometry}><lineBasicMaterial color="red" linewidth={3} /></line>);
            }
        }

        return previews;
    };

    return (
        <>
            {/* Visualisasi Titik */}
            {points.map((p, index) => (
                <mesh key={`p_${index}`} position={p}>
                    <sphereGeometry args={[0.08, 16, 16]} />
                    <meshBasicMaterial color={index === 0 ? 'red' : 'green'} /> 
                </mesh>
            ))}
            
            {/* Visualisasi Titik Bulge Sementara */}
             {arcTempBulge && (
                 <mesh position={arcTempBulge}>
                    <sphereGeometry args={[0.06, 16, 16]} />
                    <meshBasicMaterial color={'blue'} /> 
                 </mesh>
             )}

            {/* Preview Garis/Arc */}
            {renderPreview()}

            {/* Render Bidang Tertutup (HORIZONTAL di lantai) */}
            {activeShapes.map((geo, index) => (
                <mesh 
                    key={`shape-${index}`} 
                    geometry={geo} 
                    position={[0, 0.001, 0]} 
                > 
                    <meshStandardMaterial color={'gray'} side={THREE.DoubleSide} transparent opacity={0.8} /> 
                </mesh>
            ))}
        </>
    );
};

export default ArcTool;