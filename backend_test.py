import requests
import sys
import json
from datetime import datetime

class RestaurantAPITester:
    def __init__(self, base_url="https://mesa-cocina.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.waiter_id = None
        self.order_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, params=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}" if endpoint else self.api_url
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    if isinstance(response_data, dict) and len(str(response_data)) < 500:
                        print(f"   Response: {response_data}")
                    elif isinstance(response_data, list):
                        print(f"   Response: List with {len(response_data)} items")
                    return success, response_data
                except:
                    return success, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {error_data}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_root_endpoint(self):
        """Test root API endpoint"""
        return self.run_test("Root API Endpoint", "GET", "", 200)

    def test_initialize_menu(self):
        """Test menu initialization"""
        return self.run_test("Initialize Menu", "POST", "initialize-menu", 200)

    def test_get_menu(self):
        """Test getting menu items"""
        success, response = self.run_test("Get Menu", "GET", "menu", 200)
        if success and isinstance(response, list):
            print(f"   Menu has {len(response)} items")
            categories = set(item.get('category', '') for item in response)
            print(f"   Categories: {list(categories)}")
        return success, response

    def test_create_waiter(self):
        """Test creating a waiter"""
        waiter_data = {
            "name": "Ana García"
        }
        success, response = self.run_test("Create Waiter", "POST", "waiters", 200, waiter_data)
        if success and 'id' in response:
            self.waiter_id = response['id']
            print(f"   Created waiter with ID: {self.waiter_id}")
        return success, response

    def test_get_waiters(self):
        """Test getting waiters"""
        success, response = self.run_test("Get Waiters", "GET", "waiters", 200)
        if success and isinstance(response, list):
            print(f"   Found {len(response)} waiters")
        return success, response

    def test_create_order(self):
        """Test creating an order"""
        if not self.waiter_id:
            print("❌ Cannot create order - no waiter ID available")
            return False, {}

        order_data = {
            "table_number": 5,
            "waiter_id": self.waiter_id,
            "items": [
                {
                    "menu_item_id": "test-item-1",
                    "menu_item_name": "Hamburguesa Clásica",
                    "quantity": 2,
                    "notes": ""
                },
                {
                    "menu_item_id": "test-item-2", 
                    "menu_item_name": "Coca Cola",
                    "quantity": 1,
                    "notes": ""
                }
            ],
            "notes": "Sin cebolla"
        }
        
        success, response = self.run_test("Create Order", "POST", "orders", 200, order_data)
        if success and 'id' in response:
            self.order_id = response['id']
            print(f"   Created order with ID: {self.order_id}")
        return success, response

    def test_get_orders(self):
        """Test getting orders"""
        success, response = self.run_test("Get Orders", "GET", "orders", 200)
        if success and isinstance(response, list):
            print(f"   Found {len(response)} orders")
        return success, response

    def test_get_single_order(self):
        """Test getting a single order"""
        if not self.order_id:
            print("❌ Cannot get order - no order ID available")
            return False, {}
            
        success, response = self.run_test("Get Single Order", "GET", f"orders/{self.order_id}", 200)
        return success, response

    def test_update_order_status(self):
        """Test updating order status"""
        if not self.order_id:
            print("❌ Cannot update order - no order ID available")
            return False, {}

        # Test updating to "En preparación"
        status_data = {"status": "En preparación"}
        success1, _ = self.run_test("Update Order Status (En preparación)", "PUT", f"orders/{self.order_id}/status", 200, status_data)
        
        # Test updating to "Listo"
        status_data = {"status": "Listo"}
        success2, _ = self.run_test("Update Order Status (Listo)", "PUT", f"orders/{self.order_id}/status", 200, status_data)
        
        # Test updating to "Entregado"
        status_data = {"status": "Entregado"}
        success3, _ = self.run_test("Update Order Status (Entregado)", "PUT", f"orders/{self.order_id}/status", 200, status_data)
        
        return success1 and success2 and success3, {}

    def test_websocket_endpoints(self):
        """Test WebSocket endpoint availability (basic connectivity)"""
        print(f"\n🔍 Testing WebSocket Endpoints...")
        
        # Test kitchen WebSocket
        kitchen_ws_url = f"{self.base_url.replace('https://', 'wss://').replace('http://', 'ws://')}/ws/kitchen"
        print(f"   Kitchen WebSocket URL: {kitchen_ws_url}")
        
        # Test waiter WebSocket
        if self.waiter_id:
            waiter_ws_url = f"{self.base_url.replace('https://', 'wss://').replace('http://', 'ws://')}/ws/waiter/{self.waiter_id}"
            print(f"   Waiter WebSocket URL: {waiter_ws_url}")
        
        print("   ℹ️  WebSocket endpoints configured (actual connection testing requires browser)")
        return True, {}

def main():
    print("🍽️  Restaurant API Testing Suite")
    print("=" * 50)
    
    tester = RestaurantAPITester()
    
    # Run all tests in sequence
    tests = [
        tester.test_root_endpoint,
        tester.test_initialize_menu,
        tester.test_get_menu,
        tester.test_create_waiter,
        tester.test_get_waiters,
        tester.test_create_order,
        tester.test_get_orders,
        tester.test_get_single_order,
        tester.test_update_order_status,
        tester.test_websocket_endpoints
    ]
    
    for test in tests:
        try:
            test()
        except Exception as e:
            print(f"❌ Test failed with exception: {str(e)}")
    
    # Print final results
    print("\n" + "=" * 50)
    print(f"📊 Final Results: {tester.tests_passed}/{tester.tests_run} tests passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print("⚠️  Some tests failed - check logs above")
        return 1

if __name__ == "__main__":
    sys.exit(main())