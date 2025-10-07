import React, { useState, useMemo } from 'react';
import { Vector3, ArcCurve, Shape, BufferGeometry } from 'three';
import { Line, Sphere } from '@react-three/drei';

// Komponen untuk menggambar busur dan bidangnya
const Arc = ({ points }) => {
  // Hitung geometri busur hanya jika 3 titik sudah ada
  const { curvePoints, shape } = useMemo(() => {
    if (points.length !== 3) return { curvePoints: null, shape: null };

    const [p1, p2, p3] = points.map(p => new Vector3(...p));

    // Kalkulasi untuk menemukan pusat, radius, dan sudut dari 3 titik
    // Ini adalah bagian geometri yang cukup kompleks
    const ba = p1.clone().sub(p2);
    const bc = p3.clone().sub(p2);
    const dot = ba.dot(bc);
    const cross = new Vector3().crossVectors(ba, bc);
    const denom = 2 * cross.lengthSq();

    if (denom === 0) return { curvePoints: null, shape: null }; // Titik-titik kolinear

    const o = ba.lengthSq() * (bc.x * cross.x + bc.y * cross.y + bc.z * cross.z);
    const p = bc.lengthSq() * (ba.x * cross.x + ba.y * cross.y + ba.z * cross.z);
    const q = dot * (ba.x * cross.x + ba.y * cross.y + ba.z * cross.z);

    const center = p2.clone().add(
      ba.clone().multiplyScalar(o - q).add(bc.clone().multiplyScalar(p-q)).divideScalar(denom)
    );

    const radius = p1.distanceTo(center);

    const v1 = p1.clone().sub(center);
    const v3 = p3.clone().sub(center);

    let startAngle = Math.atan2(v1.z, v1.x);
    let endAngle = Math.atan2(v3.z, v3.x);

    // Pastikan arah busur benar
    const v2 = p2.clone().sub(center);
    const midAngle = Math.atan2(v2.z, v2.x);

    if (endAngle < startAngle) endAngle += 2 * Math.PI;
    if (!(midAngle > startAngle && midAngle < endAngle)) {
        [startAngle, endAngle] = [endAngle, startAngle];
        if (endAngle < startAngle) endAngle += 2 * Math.PI;
    }

    const curve = new ArcCurve(center.x, center.z, radius, startAngle, endAngle, false);
    const calculatedPoints = curve.getPoints(50); // 50 segmen untuk kehalusan

    // Buat bentuk untuk bidang (Fitur 3)
    const arcShape = new Shape();
    arcShape.moveTo(p1.x, p1.z);
    arcShape.absarc(center.x, center.z, radius, startAngle, endAngle, false);
    arcShape.lineTo(center.x, center.z); // Tutup bentuknya seperti potongan pie
    arcShape.closePath();

    return { curvePoints: calculatedPoints, shape: arcShape };

  }, [points]);

  if (!curvePoints) return null;

  // Render Garis Busur
  const lineGeometry = new BufferGeometry().setFromPoints(curvePoints);

  return (
    <>
      <line geometry={lineGeometry}>
        <lineBasicMaterial color="yellow" linewidth={3} />
      </line>

      {/* Fitur 3: Render Bidang jika bentuk tertutup */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position-y={0.01}>
        <shapeGeometry args={[shape]} />
        <meshStandardMaterial color="lightblue" transparent opacity={0.7} side={2} />
      </mesh>
    </>
  );
};


export const ArcCreator = () => {
  const [points, setPoints] = useState([]);

  const handlePlaneClick = (event) => {
    // Hentikan propagasi agar tidak memicu orbit control
    event.stopPropagation();

    const newPoint = [event.point.x, 0, event.point.z]; // Proyeksikan ke bidang XZ

    setPoints(currentPoints => {
        // Jika sudah ada 3 titik, reset.
        if (currentPoints.length >= 3) {
            return [newPoint];
        }
        return [...currentPoints, newPoint];
    });
  };

  return (
    <>
      {/* Bidang tak terlihat untuk menangkap klik mouse */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]} // Posisikan horizontal
        position={[0, 0, 0]}
        onClick={handlePlaneClick}
        visible={false} // Buat tidak terlihat
      >
        <planeGeometry args={[100, 100]} />
      </mesh>

      {/* Tampilkan titik yang sudah diklik sebagai bola kecil */}
      {points.map((point, index) => (
        <Sphere key={index} position={point} args={[0.1, 16, 16]}>
          <meshStandardMaterial color="red" />
        </Sphere>
      ))}

      {/* Render komponen Arc dengan titik-titik yang ada */}
      {points.length > 0 && <Arc points={points} />}
    </>
  );
};