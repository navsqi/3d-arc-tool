import React from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Grid } from '@react-three/drei';
import ArcTool from './ArcTool';

const Scene = () => {
  return (
    // <Canvas> adalah container utama R3F
    <Canvas 
      camera={{ position: [5, 5, 5], fov: 60 }}
      // Tambahkan onPointerMissed untuk menangkap klik di luar objek 3D
      // yang akan kita gunakan untuk memulai/mengakhiri Arc.
      // event.target akan menjadi canvas itu sendiri.
      onPointerMissed={(e) => {
        // Logika interaksi akan diurus di ArcTool.jsx
      }}
    >
      {/* Pencahayaan */}
      <ambientLight intensity={0.7} />
      <pointLight position={[10, 10, 10]} intensity={1.5} />
      
      {/* 1. Sketch Plane (Bidang XY: Merah-Hijau, Z=0) */}
      {/* Grid: Memvisualisasikan bidang datar (horizontal/dasar) */}
      <Grid 
        args={[20, 20]} // Ukuran grid
        position={[0, 0, 0]} 
        cellColor={'#444444'} 
        sectionColor={'#666666'} 
        cellSize={1}
        sectionSize={5}
        fadeDistance={50}
        // Bidang Grid menjadi target Raycasting untuk interaksi
      />

      {/* AxesHelper: Memvisualisasikan sumbu (Merah X, Hijau Y, Biru Z) */}
      <axesHelper args={[5]} /> 

      {/* Kontrol Kamera */}
      <OrbitControls makeDefault />

      {/* Komponen Arc Tool */}
      <ArcTool /> 
    </Canvas>
  );
};

export default Scene;