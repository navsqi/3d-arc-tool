import React, { useRef, useState, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Grid, AxesHelper } from '@react-three/drei';
import ArcTool from './ArcTool'; // Gunakan ArcTool yang sudah disederhanakan

const Scene = () => {
  return (
    <Canvas camera={{ position: [5, 5, 5], fov: 75 }}>
      {/* Pencahayaan */}
      <ambientLight intensity={0.7} />
      <pointLight position={[10, 10, 10]} intensity={1.5} />
      
      {/* Bidang XZ (Lantai) */}
      <Grid args={[20, 20]} position={[0, 0, 0]} cellColor={'#444'} sectionColor={'#666'} fadeDistance={50} />
      <axesHelper args={[5]} /> 

      {/* Komponen Arc Tool Utama */}
      <ArcTool /> 
      <OrbitControls makeDefault />
    </Canvas>
  );
};

export default Scene;