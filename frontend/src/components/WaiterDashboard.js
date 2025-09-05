import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { toast } from 'sonner';
import { 
  User, 
  LogOut, 
  Plus, 
  Clock, 
  CheckCircle, 
  AlertCircle,
  Bell
} from 'lucide-react';
import OrderForm from './OrderForm';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const WaiterDashboard = ({ waiter, onLogout }) => {
  const [orders, setOrders] = useState([]);
  const [showOrderForm, setShowOrderForm] = useState(false);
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
    const wsUrl = `${BACKEND_URL.replace('https://', 'wss://').replace('http://', 'ws://')}/ws/waiter/${waiter.id}`;
    const ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
      console.log('WebSocket connected for waiter:', waiter.name);
      setWebsocket(ws);
    };
    
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      console.log('WebSocket message:', data);
      
      if (data.type === 'order_ready') {
        toast.success(data.message, {
          description: `Mesa ${data.order.table_number} - ${data.order.items.length} platillo(s)`,
          duration: 5000,
        });
        
        // Play notification sound
        playNotificationSound();
        
        // Refresh orders
        fetchOrders();
      }
    };
    
    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
    
    ws.onclose = () => {
      console.log('WebSocket disconnected');
      // Attempt to reconnect after 3 seconds
      setTimeout(() => {
        setupWebSocket();
      }, 3000);
    };
  };

  const playNotificationSound = () => {
    // Create a simple beep sound
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.value = 800;
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.5);
  };

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API}/orders`);
      // Filter orders for this waiter
      const waiterOrders = response.data.filter(order => order.waiter_id === waiter.id);
      setOrders(waiterOrders);
    } catch (error) {
      toast.error('Error al cargar órdenes');
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleOrderCreated = () => {
    setShowOrderForm(false);
    fetchOrders();
    toast.success('Orden creada exitosamente');
  };

  const markAsDelivered = async (orderId) => {
    try {
      await axios.put(`${API}/orders/${orderId}/status`, {
        status: 'Entregado'
      });
      
      fetchOrders();
      toast.success('Orden marcada como entregada');
    } catch (error) {
      toast.error('Error al actualizar orden');
      console.error('Error updating order:', error);
    }
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      'Nueva': { variant: 'secondary', icon: Clock },
      'En preparación': { variant: 'warning', icon: AlertCircle },
      'Listo': { variant: 'success', icon: CheckCircle },
      'Entregado': { variant: 'outline', icon: CheckCircle }
    };
    
    const config = statusConfig[status] || statusConfig['Nueva'];
    const Icon = config.icon;
    
    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <Icon className="h-3 w-3" />
        {status}
      </Badge>
    );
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

  if (showOrderForm) {
    return (
      <OrderForm
        waiter={waiter}
        onCancel={() => setShowOrderForm(false)}
        onOrderCreated={handleOrderCreated}
      />
    );
  }

  const summary = getOrdersSummary();

  return (
    <div className="dashboard-container">
      {/* Header */}
      <div className="dashboard-header">
        <div>
          <h1 className="dashboard-title">Panel Mesero</h1>
          <div className="waiter-info">
            <User className="h-4 w-4" />
            <span>{waiter.name}</span>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <Button 
            onClick={() => setShowOrderForm(true)}
            className="bg-green-600 hover:bg-green-700"
          >
            <Plus className="h-4 w-4 mr-2" />
            Nueva Orden
          </Button>
          
          <Button 
            variant="outline" 
            onClick={onLogout}
          >
            <LogOut className="h-4 w-4 mr-2" />
            Salir
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="dashboard-content">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-blue-600">
                {summary['Nueva'] || 0}
              </div>
              <div className="text-sm text-muted-foreground">Nuevas</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-yellow-600">
                {summary['En preparación'] || 0}
              </div>
              <div className="text-sm text-muted-foreground">En Preparación</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-green-600">
                {summary['Listo'] || 0}
              </div>
              <div className="text-sm text-muted-foreground">Listas</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-gray-600">
                {summary['Entregado'] || 0}
              </div>
              <div className="text-sm text-muted-foreground">Entregadas</div>
            </CardContent>
          </Card>
        </div>

        {/* Orders */}
        {loading ? (
          <div className="loading">
            <div className="spinner"></div>
          </div>
        ) : orders.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <div className="text-muted-foreground">
                No tienes órdenes activas
              </div>
              <Button 
                onClick={() => setShowOrderForm(true)}
                className="mt-4"
              >
                <Plus className="h-4 w-4 mr-2" />
                Crear Primera Orden
              </Button>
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
                      <CardTitle className="text-lg">
                        Mesa {order.table_number}
                      </CardTitle>
                      <div className="text-sm text-muted-foreground">
                        {formatTime(order.created_at)}
                      </div>
                    </div>
                    {getStatusBadge(order.status)}
                  </div>
                </CardHeader>
                
                <CardContent>
                  <div className="space-y-2">
                    {order.items.map((item, index) => (
                      <div key={index} className="flex justify-between items-center">
                        <span className="text-sm">{item.menu_item_name}</span>
                        <Badge variant="outline" className="text-xs">
                          x{item.quantity}
                        </Badge>
                      </div>
                    ))}
                  </div>
                  
                  {order.notes && (
                    <div className="mt-3 p-2 bg-yellow-50 border-l-2 border-yellow-400 text-sm">
                      <strong>Notas:</strong> {order.notes}
                    </div>
                  )}
                  
                  {order.status === 'Listo' && (
                    <div className="mt-4">
                      <Button 
                        onClick={() => markAsDelivered(order.id)}
                        className="w-full bg-green-600 hover:bg-green-700"
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Marcar como Entregado
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default WaiterDashboard;