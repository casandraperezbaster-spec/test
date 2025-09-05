import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { toast } from 'sonner';
import { User, LogIn } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const WaiterLogin = ({ onLogin }) => {
  const [waiters, setWaiters] = useState([]);
  const [newWaiterName, setNewWaiterName] = useState('');
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchWaiters();
  }, []);

  const fetchWaiters = async () => {
    try {
      const response = await axios.get(`${API}/waiters`);
      setWaiters(response.data);
    } catch (error) {
      toast.error('Error al cargar meseros');
      console.error('Error fetching waiters:', error);
    }
  };

  const handleWaiterSelect = async (waiter) => {
    setLoading(true);
    try {
      // Simulate login delay
      await new Promise(resolve => setTimeout(resolve, 500));
      onLogin(waiter);
      toast.success(`¡Bienvenido ${waiter.name}!`);
    } catch (error) {
      toast.error('Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateWaiter = async (e) => {
    e.preventDefault();
    if (!newWaiterName.trim()) {
      toast.error('Por favor ingresa un nombre');
      return;
    }

    setCreating(true);
    try {
      const response = await axios.post(`${API}/waiters`, {
        name: newWaiterName.trim()
      });
      
      setWaiters([...waiters, response.data]);
      setNewWaiterName('');
      toast.success('Mesero creado exitosamente');
    } catch (error) {
      toast.error('Error al crear mesero');
      console.error('Error creating waiter:', error);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-title">
          🍽️ Sistema Restaurante
        </div>
        <div className="login-subtitle">
          Selecciona tu perfil de mesero
        </div>

        {/* Existing Waiters */}
        <div className="space-y-3 mb-6">
          {waiters.map((waiter) => (
            <Button
              key={waiter.id}
              variant="outline"
              className="w-full justify-start h-auto p-4 text-left"
              onClick={() => handleWaiterSelect(waiter)}
              disabled={loading}
            >
              <User className="mr-3 h-5 w-5" />
              <div>
                <div className="font-semibold">{waiter.name}</div>
                <div className="text-sm text-muted-foreground">Mesero</div>
              </div>
            </Button>
          ))}
        </div>

        {/* Create New Waiter */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Nuevo Mesero</CardTitle>
            <CardDescription>
              Crea un nuevo perfil de mesero
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateWaiter} className="space-y-3">
              <Input
                placeholder="Nombre del mesero"
                value={newWaiterName}
                onChange={(e) => setNewWaiterName(e.target.value)}
                disabled={creating}
              />
              <Button 
                type="submit" 
                className="w-full"
                disabled={creating || !newWaiterName.trim()}
              >
                <LogIn className="mr-2 h-4 w-4" />
                {creating ? 'Creando...' : 'Crear y Entrar'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Kitchen Access Link */}
        <div className="mt-6 text-center">
          <a 
            href="/cocina" 
            className="text-sm text-blue-600 hover:text-blue-800 underline"
          >
            Acceso a Cocina →
          </a>
        </div>
      </div>
    </div>
  );
};

export default WaiterLogin;