import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import './App.css';
import WaiterLogin from './components/WaiterLogin';
import WaiterDashboard from './components/WaiterDashboard';
import KitchenDashboard from './components/KitchenDashboard';
import { Toaster } from './components/ui/sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function App() {
  const [currentWaiter, setCurrentWaiter] = useState(null);

  // Check for saved waiter session
  useEffect(() => {
    const savedWaiter = localStorage.getItem('currentWaiter');
    if (savedWaiter) {
      setCurrentWaiter(JSON.parse(savedWaiter));
    }
  }, []);

  const handleWaiterLogin = (waiter) => {
    setCurrentWaiter(waiter);
    localStorage.setItem('currentWaiter', JSON.stringify(waiter));
  };

  const handleWaiterLogout = () => {
    setCurrentWaiter(null);
    localStorage.removeItem('currentWaiter');
  };

  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          {/* Waiter Routes */}
          <Route 
            path="/" 
            element={
              currentWaiter ? 
                <Navigate to="/mesero" replace /> : 
                <WaiterLogin onLogin={handleWaiterLogin} />
            } 
          />
          <Route 
            path="/mesero" 
            element={
              currentWaiter ? 
                <WaiterDashboard 
                  waiter={currentWaiter} 
                  onLogout={handleWaiterLogout}
                /> : 
                <Navigate to="/" replace />
            } 
          />
          
          {/* Kitchen Route */}
          <Route path="/cocina" element={<KitchenDashboard />} />
          
          {/* Default redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" />
    </div>
  );
}

export default App;