import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { getAllFormsOrdered } from './data/forms-config';
import GenericDashboard from './pages/GenericDashboard';

function App() {
  const forms = getAllFormsOrdered();

  return (
    <Router>
      <Routes>
        {/* Redirect root to the main dashboard file to maintain URL consistency */}
        <Route path="/" element={<Navigate to="/index.html" replace />} />

        {/* Generate routes for all 16 dashboards */}
        {forms.map(form => (
          <Route
            key={form.id}
            path={`/${form.htmlFile}`}
            element={<GenericDashboard config={form} />}
          />
        ))}

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/index.html" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
