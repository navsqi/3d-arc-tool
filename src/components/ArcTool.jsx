import React, { useState, useRef, useEffect, useCallback } from 'react';
import * as THREE from 'three';
import { useThree, useFrame } from '@react-three/fiber';

// State untuk mode penggambaran
const DRAWING_STATE = {
    IDLE: 0,
    P1_START: 1,      // Klik 1: Titik Awal
    P2_END: 2,        // Klik 2: Titik Akhir
    P3_RADIUS: 3,     // Klik 3: Titik pada busur (menentukan radius/lengkungan)
};

// -------------------------------------------------------------------
// FUNGSI HELPER MATEMATIKA (DI LUAR KOMPONEN)
// -------------------------------------------------------------------

const getCircleCenterFrom3Points = (p1, p2, p3) => {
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
// KOMPONEN ARCTOOL UTAMA
// -------------------------------------------------------------------

const ArcTool = () => {
    const { camera, gl } = useThree();
    
    const [points, setPoints] = useState([]); 
    const [drawingState, setDrawingState] = useState(DRAWING_STATE.IDLE);
    const [arcSegments, setArcSegments] = useState([]); 
    const [closedShapes, setClosedShapes] = useState([]); 
    const [hoveredPointIndex, setHoveredPointIndex] = useState(null); 
    const [resumePoint, setResumePoint] = useState(null); 

    const raycastPlane = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
    const cursorPoint = useRef(new THREE.Vector3()); 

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
    
    
    const createArcSegment = useCallback((p1, p2, p3) => {
        const center2D = getCircleCenterFrom3Points(
            new THREE.Vector3(p1.x, p1.z, 0), 
            new THREE.Vector3(p2.x, p2.z, 0), 
            new THREE.Vector3(p3.x, p3.z, 0)
        );

        if (!center2D) {
            console.warn("Titik segaris, tidak dapat membentuk busur.");
            setPoints([p2]); 
            return;
        }

        const cx = center2D.x; 
        const cz = center2D.y; 
        const radius = Math.sqrt(
            Math.pow(p1.x - cx, 2) + Math.pow(p1.z - cz, 2)
        );
        
        const startAngle = Math.atan2(p1.z - cz, p1.x - cx);
        const endAngle = Math.atan2(p2.z - cz, p2.x - cx);
        const orientation = (p2.x - p1.x) * (p3.z - p1.z) - (p2.z - p1.z) * (p3.x - p1.x);
        const clockwise = orientation > 0;
        
        const curve = new THREE.ArcCurve(cx, cz, radius, startAngle, endAngle, clockwise);
        const vertices = curve.getPoints(50).map(v => new THREE.Vector3(v.x, 0, v.y));
        const geometry = new THREE.BufferGeometry().setFromPoints(vertices);
        
        setArcSegments(prev => [...prev, geometry]);
        setPoints([p2]); // P2 menjadi P1 untuk segmen berikutnya
       
    }, [setPoints, setArcSegments]); 


    // Penanganan klik mouse
    const handleClick = useCallback((event) => {
        if (event.target !== gl.domElement && !resumePoint) return;

        const newPoint = get3DPoint(event.clientX, event.clientY);

        // --- LOGIKA RESUME DRAWING (Snap) ---
        if (drawingState === DRAWING_STATE.IDLE && resumePoint) {
            setPoints([resumePoint]);
            setDrawingState(DRAWING_STATE.P1_START);
            setResumePoint(null); 
            setHoveredPointIndex(null);
            return;
        }
        // --- AKHIR LOGIKA RESUME ---
        
        if (drawingState === DRAWING_STATE.IDLE) {
            setPoints([newPoint]);
            setDrawingState(DRAWING_STATE.P1_START);
            
        } else if (drawingState === DRAWING_STATE.P1_START) {
            setPoints(prev => [...prev, newPoint]);
            setDrawingState(DRAWING_STATE.P2_END);

        } else if (drawingState === DRAWING_STATE.P2_END) {
            // KLIK 3: Titik Radius/Lengkungan (P3)
            createArcSegment(points[0], points[1], newPoint);
            setDrawingState(DRAWING_STATE.P1_START); 
        }
    }, [drawingState, points, createArcSegment, gl, get3DPoint, resumePoint]);

    
    // [PERBAIKAN] Logika Reset ESC Bertahap
    const resetDrawingState = useCallback(() => {
        if (drawingState === DRAWING_STATE.P2_END) {
            // Membatalkan P3. Kembali ke P1 dan P2 (menunggu P3 baru)
            setPoints(prev => prev.slice(0, 2)); 
            setDrawingState(DRAWING_STATE.P2_END); 
            
        } else if (drawingState === DRAWING_STATE.P1_START) {
            // Jika ada segmen yang sudah selesai, kembali ke IDLE
            if (arcSegments.length > 0) {
                 setDrawingState(DRAWING_STATE.IDLE);
                 // Tidak perlu setPoints, karena points[0] sudah berisi P_end
            } else {
                 // Jika belum ada segmen, clear semua
                 setPoints([]);
                 setDrawingState(DRAWING_STATE.IDLE);
            }
        } else if (drawingState === DRAWING_STATE.IDLE && points.length > 0) {
             // Jika IDLE dan ada poin tersisa (setelah batal), bersihkan
             setPoints([]);
             setDrawingState(DRAWING_STATE.IDLE);
        }
    }, [drawingState, points, arcSegments.length]);

    
    // Tambahkan Event Listener Keyboard
    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                resetDrawingState();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('click', handleClick);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('click', handleClick);
        };
    }, [resetDrawingState, handleClick]);


    // 3. Preview Arc (Update posisi kursor setiap frame)
    useFrame(({ raycaster }) => {
        if (drawingState === DRAWING_STATE.IDLE) return;
        
        const intersection = new THREE.Vector3();
        raycaster.ray.intersectPlane(raycastPlane.current, intersection);
        intersection.y = 0; 
        
        if (drawingState === DRAWING_STATE.P1_START || drawingState === DRAWING_STATE.P2_END) {
             cursorPoint.current = intersection; 
             setPoints(prev => [...prev]); 
        }
    });


    // Logic Render Preview
     const renderPreview = () => {
        const currentCursor = cursorPoint.current;
        const previews = [];

        if (drawingState === DRAWING_STATE.P1_START && points.length === 1) {
            const linePoints = [points[0], currentCursor];
            const lineGeometry = new THREE.BufferGeometry().setFromPoints(linePoints);
            previews.push(<line key="preview_line" geometry={lineGeometry}><lineBasicMaterial color={hoveredPointIndex !== null ? 0x00ff00 : 0xffff00} linewidth={3} /></line>); 
            
        } else if (drawingState === DRAWING_STATE.P2_END && points.length === 2) {
            const [p1, p2] = points; 

            const segmentPoints = [p1, p2];
            const segmentGeometry = new THREE.BufferGeometry().setFromPoints(segmentPoints);
            previews.push(<line key="segment_line" geometry={segmentGeometry}><lineBasicMaterial color={0xffff00} linewidth={3} /></line>);
            
            const center2D = getCircleCenterFrom3Points(
                new THREE.Vector3(p1.x, p1.z, 0), 
                new THREE.Vector3(p2.x, p2.z, 0), 
                new THREE.Vector3(currentCursor.x, currentCursor.z, 0)
            );
            
            if (!center2D) return previews; 

            const cx = center2D.x; 
            const cz = center2D.y; 
            const radius = Math.sqrt(Math.pow(p1.x - cx, 2) + Math.pow(p1.z - cz, 2));
            const startAngle = Math.atan2(p1.z - cz, p1.x - cx);
            const endAngle = Math.atan2(p2.z - cz, p2.x - cx);
            const orientation = (p2.x - p1.x) * (currentCursor.z - p1.z) - (p2.z - p1.z) * (currentCursor.x - p1.x);
            const clockwise = orientation > 0; 

            const curve = new THREE.ArcCurve(cx, cz, radius, startAngle, endAngle, clockwise);
            const arcPoints = curve.getPoints(50); 
            const arcGeometry = new THREE.BufferGeometry().setFromPoints(arcPoints.map(v => new THREE.Vector3(v.x, 0, v.y)));
            
            previews.push(<line key="arc_preview" geometry={arcGeometry}><lineBasicMaterial color={0x00ff00} linewidth={3} /></line>);
        }
        return previews;
    };


 return (
        <>
            {/* Visualisasi Titik P1 dan P2 sementara (Saat sedang menggambar) */}
            {points.length > 0 && drawingState !== DRAWING_STATE.IDLE && points.map((p, index) => (
                <mesh 
                    key={index} 
                    position={p}
                    onPointerOver={(e) => {
                        e.stopPropagation(); 
                        setHoveredPointIndex(index);
                        setResumePoint(p);
                    }}
                    onPointerOut={() => {
                        setHoveredPointIndex(null);
                        setResumePoint(null);
                    }}
                >
                    <sphereGeometry args={[0.08, 16, 16]} />
                    <meshBasicMaterial 
                        color={index === 0 ? (hoveredPointIndex === 0 ? 0x00ff00 : 0xff0000) : (hoveredPointIndex === 1 ? 0x00ff00 : 0x00ff00)} 
                    /> 
                </mesh>
            ))}
            
            {/* ------------------------------------------------------------------- */}
            {/* TITIK AWAL/AKHIR PERMANEN (Snapping Points) - WAJIB TERLIHAT */}
            {/* ------------------------------------------------------------------- */}
            {arcSegments.length > 0 && (() => {
                const geoArray = arcSegments[0].attributes.position.array;
                // Titik P1 Poliline (Index 0)
                const p1Polyline = new THREE.Vector3(geoArray[0], geoArray[1], geoArray[2]);
                
                // Titik Akhir Poliline (P_END - dari points[0] saat ini)
                const pEndPolyline = points[0];

                const snappingPoints = [];

                // Titik P1 (Merah) - Titik Awal Poliline
                snappingPoints.push(
                    <mesh
                        key={100}
                        position={p1Polyline} 
                        onPointerOver={(e) => {
                            e.stopPropagation();
                            setHoveredPointIndex(100); 
                            setResumePoint(p1Polyline);
                        }}
                        onPointerOut={() => {
                            setHoveredPointIndex(null);
                            setResumePoint(null);
                        }}
                    >
                        <sphereGeometry args={[0.08, 16, 16]} />
                        <meshBasicMaterial color={hoveredPointIndex === 100 ? 0x00ff00 : 0xff0000} /> 
                    </mesh>
                );

                // Titik Akhir (Hijau) - P_END (Hanya jika IDLE atau ada segmen baru)
                if (drawingState === DRAWING_STATE.IDLE || points.length === 1) {
                     snappingPoints.push(
                        <mesh
                            key={99}
                            position={pEndPolyline} 
                            onPointerOver={(e) => {
                                e.stopPropagation();
                                setHoveredPointIndex(99); 
                                setResumePoint(pEndPolyline);
                            }}
                            onPointerOut={() => {
                                setHoveredPointIndex(null);
                                setResumePoint(null);
                            }}
                        >
                            <sphereGeometry args={[0.08, 16, 16]} />
                            <meshBasicMaterial color={hoveredPointIndex === 99 ? 0x00ff00 : 0x00ff00} /> 
                        </mesh>
                    );
                }

                return snappingPoints;
            })()}

            {/* Render Segmen Busur Terbuka yang sudah jadi */}
            {arcSegments.map((geo, index) => (
                <group key={`arc_group_${index}`}>
                    <line geometry={geo} position={[0, 0.001, 0]}>
                        <lineBasicMaterial color={0x00ffff} linewidth={5} /> 
                    </line>
                </group>
            ))}

            {/* Render Bidang Tertutup */}
            {closedShapes.map((geo, index) => (
                <mesh 
                    key={`closed_shape_${index}`} 
                    geometry={geo} 
                    position={[0, 0.001, 0]} 
                > 
                    <meshStandardMaterial color={0x800080} side={THREE.DoubleSide} transparent opacity={0.6} /> 
                </mesh>
            ))}

            {/* Preview Garis/Arc */}
            {renderPreview()}
        </>
    );
};

export default ArcTool;