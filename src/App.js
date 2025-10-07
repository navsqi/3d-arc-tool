import React, { useState, useEffect } from 'react';
import Scene from './components/Scene';

// Komponen Modal Instruksi
const InstructionModal = ({ onClose }) => {
  return (
    <div className="modal-backdrop overflow-y-auto">
      <div className="modal-content">
        <h2 className="text font-bold mb-4">Instruksi Arc Tool 3D</h2>
        <p className="mb-4">Selamat datang! Berikut panduan dasar untuk menggambar polyline dan busur:</p>
        <table className="w-full text-left border-collapse mb-4 text-xs">
          <thead>
            <tr className="border-b">
              <th className="py-2 pr-4">Aksi</th>
              <th className="py-2">Fungsi</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="py-2 font-mono">Mouse Left Click (Kanvas)</td>
              <td className="py-2">Menetapkan Titik (P1, P2, P3) untuk Segmen Busur.</td>
            </tr>
            <tr className="border-b">
              <td className="py-2 font-mono">Mouse Right Click (Kanvas)</td>
              <td className="py-2">Menggeser tampilan kamera secara horizontal/vertikal (Pan/Geser).</td>
            </tr>
            <tr className="border-b">
              <td className="py-2 font-mono">Scroll Wheel (Mouse)</td>
              <td className="py-2">Memperbesar/Memperkecil tampilan (Zoom In/Out).</td>
            </tr>
            <tr className="border-b">
              <td className="py-2 font-mono">Drag Mouse Kiri (di kanvas)</td>
              <td className="py-2">Memutar sudut pandang kamera (Rotate).</td>
            </tr>
            <tr className="border-b">
              <td className="py-2 font-mono">ESC (Keyboard)</td>
              <td className="py-2">Membatalkan langkah gambar terakhir (Undo Bertahap).</td>
            </tr>
            <tr>
              <td className="py-2 font-mono">Titik Merah/Hijau (P)</td>
              <td className="py-2">Titik yang dapat di-hover dan diklik untuk menyambung gambar (Resume Drawing).</td>
            </tr>
          </tbody>
        </table>
        
        <h3 className="text font-semibold mt-4">Alur Busur (Arc):</h3>
        <p className="text-sm">Untuk setiap segmen busur baru, Anda memerlukan 3 klik:</p>
        <ol className="list-decimal list-inside ml-4 mt-2 text-xs">
            <li>Klik ke-1: Menetapkan Titik Awal Segmen ($P_1$).</li>
            <li>Klik ke-2: Menetapkan Titik Akhir Segmen ($P_2$).</li>
            <li>Klik ke-3: Menetapkan Titik Kelengkungan ($P_3$/Radius).</li>
        </ol>
        
        <button onClick={onClose} className="mt-6 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded transition-colors duration-200">
          Mulai Menggambar
        </button>
      </div>
    </div>
  );
};

function App() {
  // Mengatur showModal menjadi true secara default
  const [showModal, setShowModal] = useState(true);

  const handleCloseModal = () => {
    // Hanya menyembunyikan modal, tidak menyimpan status
    setShowModal(false);
  };

  return (
    <div style={{ width: '100vw', height: '100vh', margin: 0, padding: 0 }} className="font-sans">
      
      {/* Tampilkan Modal setiap kali dimuat */}
      {showModal && <InstructionModal onClose={handleCloseModal} />}
      
      {/* Scene Utama 3D */}
      <Scene />

      {/* Style untuk Modal */}
      <style jsx="true">{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap');
        .font-sans { font-family: 'Inter', sans-serif; }
        .modal-backdrop {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background-color: rgba(0, 0, 0, 0.7);
          display: flex;
          justify-content: center;
          align-items: center;
          z-index: 1000;
        }
        .modal-content {
          background-color: white;
          padding: 24px;
          border-radius: 12px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
          max-width: 500px;
          width: 90%;
          color: #333;
        }
        button:hover {
          transform: translateY(-1px);
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }
      `}</style>
    </div>
  );
}
export default App;