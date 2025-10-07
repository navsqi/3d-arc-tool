import Scene from './components/Scene';
import './App.css'; // Opsional untuk style

function App() {
  return (
    // Memastikan canvas mengisi seluruh viewport
    <div style={{ width: '100vw', height: '100vh', margin: 0, padding: 0 }}>
      <Scene />
    </div>
  );
}

export default App;