import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { toast } from 'sonner';
import { 
  Clock, 
  CheckCircle, 
  AlertCircle,
  Users,
  ChefHat,
  Timer,
  Bell
} from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const KitchenDashboard = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [websocket, setWebsocket] = useState(null);

  useEffect(() => {
    fetchOrders();
    setupWebSocket();
    
    return () => {
      if (websocket) {
        websocket.close();
      }
    };
  }, []);

  const setupWebSocket = () => {
    const wsUrl = `${BACKEND_URL.replace('https://', 'wss://').replace('http://', 'ws://')}/ws/kitchen`;
    const ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
      console.log('Kitchen WebSocket connected');
      setWebsocket(ws);
    };
    
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      console.log('Kitchen WebSocket message:', data);
      
      if (data.type === 'new_order') {
        toast.success('¡Nueva orden recibida!', {
          description: `Mesa ${data.order.table_number} - ${data.order.items.length} platillo(s)`,
          duration: 4000,
        });
        
        // Play notification sound
        playNotificationSound();
        
        // Refresh orders
        fetchOrders();
      } else if (data.type === 'status_update') {
        fetchOrders();
      }
    };
    
    ws.onerror = (error) => {
      console.error('Kitchen WebSocket error:', error);
    };
    
    ws.onclose = () => {
      console.log('Kitchen WebSocket disconnected');
      // Attempt to reconnect after 3 seconds
      setTimeout(() => {
        setupWebSocket();
      }, 3000);
    };
  };

  const playNotificationSound = () => {
    // Create notification sound for new orders
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.value = 1000;
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.3);
  };

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API}/orders`);
      // Sort orders by creation time and filter out delivered orders
      const activeOrders = response.data
        .filter(order => order.status !== 'Entregado')
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      setOrders(activeOrders);
    } catch (error) {
      toast.error('Error al cargar órdenes');
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateOrderStatus = async (orderId, newStatus) => {
    try {
      await axios.put(`${API}/orders/${orderId}/status`, {
        status: newStatus
      });
      
      fetchOrders();
      
      if (newStatus === 'Listo') {
        toast.success('Orden marcada como lista para servir');
      } else {
        toast.success(`Estado actualizado a: ${newStatus}`);
      }
    } catch (error) {
      toast.error('Error al actualizar orden');
      console.error('Error updating order:', error);
    }
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      'Nueva': { 
        variant: 'secondary', 
        icon: Clock, 
        color: 'bg-blue-100 text-blue-800 border-blue-200' 
      },
      'En preparación': { 
        variant: 'warning', 
        icon: AlertCircle, 
        color: 'bg-yellow-100 text-yellow-800 border-yellow-200' 
      },
      'Listo': { 
        variant: 'success', 
        icon: CheckCircle, 
        color: 'bg-green-100 text-green-800 border-green-200' 
      }
    };
    
    const config = statusConfig[status] || statusConfig['Nueva'];
    const Icon = config.icon;
    
    return (
      <Badge className={`flex items-center gap-1 ${config.color}`}>
        <Icon className="h-3 w-3" />
        {status}
      </Badge>
    );
  };

  const getElapsedTime = (createdAt) => {
    const now = new Date();
    const created = new Date(createdAt);
    const diffMs = now - created;
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'Menos de 1 min';
    if (diffMins < 60) return `${diffMins} min`;
    
    const hours = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return `${hours}h ${mins}m`;
  };

  const getTimeColor = (createdAt) => {
    const now = new Date();
    const created = new Date(createdAt);
    const diffMs = now - created;
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins > 30) return 'text-red-600';
    if (diffMins > 15) return 'text-yellow-600';
    return 'text-green-600';
  };

  const formatTime = (dateString) => {
    return new Date(dateString).toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getOrdersSummary = () => {
    const summary = orders.reduce((acc, order) => {
      acc[order.status] = (acc[order.status] || 0) + 1;
      return acc;
    }, {});
    
    return summary;
  };

  const summary = getOrdersSummary();

  return (
    <div className="dashboard-container">
      {/* Kitchen Header */}
      <div className="kitchen-header">
        <div className="flex items-center gap-4">
          <ChefHat className="h-8 w-8" />
          <div>
            <h1 className="kitchen-title">Sistema de Cocina</h1>
            <p className="text-sm opacity-90">Kitchen Display System</p>
          </div>
        </div>
        
        <div className="kitchen-stats">
          <div className="stat-item">
            <div className="stat-number">{summary['Nueva'] || 0}</div>
            <div className="stat-label">Nuevas</div>
          </div>
          
          <div className="stat-item">
            <div className="stat-number">{summary['En preparación'] || 0}</div>
            <div className="stat-label">En Preparación</div>
          </div>
          
          <div className="stat-item">
            <div className="stat-number">{summary['Listo'] || 0}</div>
            <div className="stat-label">Listas</div>
          </div>
          
          <div className="stat-item">
            <div className="stat-number">{orders.length}</div>
            <div className="stat-label">Total Activas</div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="dashboard-content">
        {loading ? (
          <div className="loading">
            <div className="spinner"></div>
          </div>
        ) : orders.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <ChefHat className="h-16 w-16 mx-auto text-gray-400 mb-4" />
              <div className="text-xl font-semibold text-gray-600 mb-2">
                No hay órdenes pendientes
              </div>
              <div className="text-gray-500">
                Las nuevas órdenes aparecerán automáticamente aquí
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="orders-grid">
            {orders.map((order) => (
              <Card 
                key={order.id} 
                className={`order-card status-${order.status.toLowerCase().replace(' ', '-')}`}
              >
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-xl font-bold">
                        Mesa {order.table_number}
                      </CardTitle>
                      <div className="text-sm text-muted-foreground">
                        Mesero: {order.waiter_name}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Orden: {formatTime(order.created_at)}
                      </div>
                    </div>
                    <div className="text-right">
                      {getStatusBadge(order.status)}
                      <div className={`text-xs font-medium mt-1 ${getTimeColor(order.created_at)}`}>
                        <Timer className="inline h-3 w-3 mr-1" />
                        {getElapsedTime(order.created_at)}
                      </div>
                    </div>
                  </div>
                </CardHeader>
                
                <CardContent>
                  <div className="space-y-3 mb-4">
                    {order.items.map((item, index) => (
                      <div key={index} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                        <div>
                          <div className="font-medium">{item.menu_item_name}</div>
                          {item.notes && (
                            <div className="text-xs text-gray-600 italic">
                              Nota: {item.notes}
                            </div>
                          )}
                        </div>
                        <Badge variant="outline" className="font-bold">
                          x{item.quantity}
                        </Badge>
                      </div>
                    ))}
                  </div>
                  
                  {order.notes && (
                    <div className="mb-4 p-3 bg-yellow-50 border-l-4 border-yellow-400 rounded">
                      <div className="text-sm">
                        <strong>Notas Especiales:</strong> {order.notes}
                      </div>
                    </div>
                  )}
                  
                  <div className="flex gap-2">
                    {order.status === 'Nueva' && (
                      <Button 
                        onClick={() => updateOrderStatus(order.id, 'En preparación')}
                        className="flex-1 bg-yellow-600 hover:bg-yellow-700"
                      >
                        <AlertCircle className="h-4 w-4 mr-2" />
                        Iniciar Preparación
                      </Button>
                    )}
                    
                    {order.status === 'En preparación' && (
                      <Button 
                        onClick={() => updateOrderStatus(order.id, 'Listo')}
                        className="flex-1 bg-green-600 hover:bg-green-700"
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Marcar como Listo
                      </Button>
                    )}
                    
                    {order.status === 'Listo' && (
                      <div className="flex-1 p-3 bg-green-100 border-2 border-green-500 rounded-lg text-center">
                        <div className="text-green-800 font-semibold">
                          <Bell className="inline h-4 w-4 mr-1" />
                          Lista para Servir
                        </div>
                        <div className="text-xs text-green-600 mt-1">
                          Esperando al mesero
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default KitchenDashboard;