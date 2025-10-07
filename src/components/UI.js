import React, { useEffect } from 'react';

function UI({ 
  updateArc, deleteArc, selectedArc, arcs, saveArcs, loadArcs, setSelectedArc,
  isDrawing, setIsDrawing, cancelDrawing, activeParams, setActiveParams 
}) {
  
  // When an arc is selected, update the active parameters
  useEffect(() => {
    if (selectedArc) {
      setActiveParams({
        radius: selectedArc.radius,
        color: selectedArc.color,
        thickness: selectedArc.thickness,
      });
    }
  }, [selectedArc, setActiveParams]);

  const handleParamChange = (e) => {
    const { name, value } = e.target;
    setActiveParams(prev => ({ ...prev, [name]: parseFloat(value) || value }));
  };

  const handleUpdateArc = () => {
    if (selectedArc) {
      updateArc(selectedArc.id, activeParams);
    }
  };

  const handleToggleDrawing = () => {
    if (isDrawing) {
      cancelDrawing();
    } else {
      setSelectedArc(null); // Deselect any arc before drawing
      setIsDrawing(true);
    }
  };

  return (
    <div className="ui-panel">
      <h2>Arc Tool</h2>

      <button onClick={handleToggleDrawing} className={isDrawing ? 'drawing-active' : ''}>
        {isDrawing ? 'Cancel Drawing' : 'Draw New Arc'}
      </button>
      {isDrawing && <p className="instructions">Click on the canvas to set the start point, then click again to set the end point.</p>}
      
      <hr />
      <h3>Arc Properties</h3>
      <p>Controls apply to the next drawn arc or the selected arc.</p>
      
      <div>
        <label>Radius:</label>
        <input type="range" name="radius" min="1" max="50" step="0.5" value={activeParams.radius} onChange={handleParamChange} />
        <span>{activeParams.radius.toFixed(1)}</span>
      </div>
      <div>
        <label>Color:</label>
        <input type="color" name="color" value={activeParams.color} onChange={handleParamChange} />
      </div>
      <div>
        <label>Thickness:</label>
        <input type="range" name="thickness" min="1" max="20" value={activeParams.thickness} onChange={handleParamChange} />
        <span>{activeParams.thickness}</span>
      </div>
      
      <button onClick={handleUpdateArc} disabled={!selectedArc}>Update Selected Arc</button>
      
      <hr />
      <h3>File</h3>
      <button onClick={saveArcs}>Save Arcs</button>
      <input type="file" onChange={loadArcs} accept=".json" />

      <hr />
      <h3>Scene Objects</h3>
      <ul>
        {arcs.map(arc => (
          <li key={arc.id} onClick={() => setSelectedArc(arc)} className={selectedArc?.id === arc.id ? 'selected' : ''}>
            Arc-{arc.id}
            {selectedArc?.id === arc.id && <button onClick={() => deleteArc(arc.id)} style={{ float: 'right' }}>X</button>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default UI;