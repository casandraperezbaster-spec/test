import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Badge } from './ui/badge';
import { toast } from 'sonner';
import { 
  ArrowLeft, 
  Plus, 
  Minus, 
  ShoppingCart,
  Send
} from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const OrderForm = ({ waiter, onCancel, onOrderCreated }) => {
  const [menu, setMenu] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('Entradas');
  const [cart, setCart] = useState([]);
  const [tableNumber, setTableNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const categories = ['Entradas', 'Platos fuertes', 'Bebidas', 'Postres'];

  useEffect(() => {
    fetchMenu();
    initializeMenu();
  }, []);

  const initializeMenu = async () => {
    try {
      await axios.post(`${API}/initialize-menu`);
    } catch (error) {
      console.log('Menu already initialized or error:', error);
    }
  };

  const fetchMenu = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API}/menu`);
      setMenu(response.data);
    } catch (error) {
      toast.error('Error al cargar el menú');
      console.error('Error fetching menu:', error);
    } finally {
      setLoading(false);
    }
  };

  const getMenuByCategory = (category) => {
    return menu.filter(item => item.category === category);
  };

  const addToCart = (menuItem) => {
    setCart(prevCart => {
      const existingItem = prevCart.find(item => item.menu_item_id === menuItem.id);
      
      if (existingItem) {
        return prevCart.map(item =>
          item.menu_item_id === menuItem.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      } else {
        return [...prevCart, {
          menu_item_id: menuItem.id,
          menu_item_name: menuItem.name,
          quantity: 1,
          notes: ''
        }];
      }
    });
  };

  const removeFromCart = (menuItemId) => {
    setCart(prevCart => {
      return prevCart.map(item =>
        item.menu_item_id === menuItemId && item.quantity > 1
          ? { ...item, quantity: item.quantity - 1 }
          : item
      ).filter(item => item.quantity > 0);
    });
  };

  const getItemQuantity = (menuItemId) => {
    const item = cart.find(item => item.menu_item_id === menuItemId);
    return item ? item.quantity : 0;
  };

  const getTotalItems = () => {
    return cart.reduce((total, item) => total + item.quantity, 0);
  };

  const handleSubmitOrder = async () => {
    if (!tableNumber || cart.length === 0) {
      toast.error('Por favor completa todos los campos requeridos');
      return;
    }

    const tableNum = parseInt(tableNumber);
    if (isNaN(tableNum) || tableNum < 1 || tableNum > 50) {
      toast.error('Número de mesa inválido (1-50)');
      return;
    }

    setSubmitting(true);
    try {
      const orderData = {
        table_number: tableNum,
        waiter_id: waiter.id,
        items: cart,
        notes: notes.trim()
      };

      await axios.post(`${API}/orders`, orderData);
      onOrderCreated();
    } catch (error) {
      toast.error('Error al crear la orden');
      console.error('Error creating order:', error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dashboard-container">
      {/* Header */}
      <div className="dashboard-header">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={onCancel}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver
          </Button>
          <div>
            <h1 className="dashboard-title">Nueva Orden</h1>
            <div className="text-sm text-muted-foreground">
              Mesero: {waiter.name}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-sm text-muted-foreground">
            Carrito: {getTotalItems()} artículos
          </div>
          <Button 
            onClick={handleSubmitOrder}
            disabled={cart.length === 0 || !tableNumber || submitting}
            className="bg-green-600 hover:bg-green-700"
          >
            <Send className="h-4 w-4 mr-2" />
            {submitting ? 'Enviando...' : 'Enviar Orden'}
          </Button>
        </div>
      </div>

      <div className="dashboard-content">
        {/* Order Details */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Detalles de la Orden</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Número de Mesa *
                </label>
                <Input
                  type="number"
                  placeholder="Ej: 5"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  min="1"
                  max="50"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">
                  Notas Especiales
                </label>
                <Textarea
                  placeholder="Alergias, preferencias, etc."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Menu Selection */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Seleccionar Platillos</CardTitle>
                
                {/* Category Tabs */}
                <div className="flex flex-wrap gap-2">
                  {categories.map((category) => (
                    <Button
                      key={category}
                      variant={selectedCategory === category ? "default" : "outline"}
                      size="sm"
                      onClick={() => setSelectedCategory(category)}
                    >
                      {category}
                    </Button>
                  ))}
                </div>
              </CardHeader>
              
              <CardContent>
                {loading ? (
                  <div className="loading">
                    <div className="spinner"></div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {getMenuByCategory(selectedCategory).map((item) => (
                      <div 
                        key={item.id} 
                        className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50"
                      >
                        <div className="flex-1">
                          <h3 className="font-semibold">{item.name}</h3>
                          <p className="text-sm text-muted-foreground">
                            {item.description}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Tiempo estimado: {item.preparation_time} min
                          </p>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          {getItemQuantity(item.id) > 0 ? (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => removeFromCart(item.id)}
                              >
                                <Minus className="h-4 w-4" />
                              </Button>
                              
                              <Badge variant="secondary" className="min-w-[30px] text-center">
                                {getItemQuantity(item.id)}
                              </Badge>
                              
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => addToCart(item)}
                              >
                                <Plus className="h-4 w-4" />
                              </Button>
                            </>
                          ) : (
                            <Button
                              size="sm"
                              onClick={() => addToCart(item)}
                            >
                              <Plus className="h-4 w-4 mr-1" />
                              Agregar
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Cart */}
          <div>
            <Card className="sticky top-24">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5" />
                  Carrito ({getTotalItems()})
                </CardTitle>
              </CardHeader>
              
              <CardContent>
                {cart.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">
                    Carrito vacío
                  </div>
                ) : (
                  <div className="space-y-3">
                    {cart.map((item) => (
                      <div 
                        key={item.menu_item_id} 
                        className="flex items-center justify-between p-2 border rounded"
                      >
                        <div className="flex-1">
                          <div className="font-medium text-sm">
                            {item.menu_item_name}
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-6 w-6 p-0"
                            onClick={() => removeFromCart(item.menu_item_id)}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          
                          <span className="text-sm font-medium min-w-[20px] text-center">
                            {item.quantity}
                          </span>
                          
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-6 w-6 p-0"
                            onClick={() => {
                              const menuItem = menu.find(m => m.id === item.menu_item_id);
                              if (menuItem) addToCart(menuItem);
                            }}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderForm;