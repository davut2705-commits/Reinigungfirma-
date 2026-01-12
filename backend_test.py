#!/usr/bin/env python3
"""
CleanFlow Backend API Testing Suite
Tests all API endpoints for the cleaning company management system
"""

import requests
import sys
import json
from datetime import datetime, timedelta
from typing import Dict, List, Optional

class CleanFlowAPITester:
    def __init__(self, base_url="https://cleansync-app-2.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_base = f"{base_url}/api"
        self.tokens = {}  # Store tokens for different users
        self.test_data = {}  # Store created test data
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def log(self, message: str, level: str = "INFO"):
        """Log test messages"""
        timestamp = datetime.now().strftime("%H:%M:%S")
        print(f"[{timestamp}] {level}: {message}")

    def run_test(self, name: str, method: str, endpoint: str, expected_status: int, 
                 data: Optional[Dict] = None, token: Optional[str] = None, 
                 params: Optional[Dict] = None) -> tuple:
        """Run a single API test"""
        url = f"{self.api_base}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if token:
            headers['Authorization'] = f'Bearer {token}'

        self.tests_run += 1
        self.log(f"Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                self.log(f"✅ {name} - Status: {response.status_code}")
                try:
                    return True, response.json()
                except:
                    return True, {}
            else:
                self.failed_tests.append({
                    'test': name,
                    'expected': expected_status,
                    'actual': response.status_code,
                    'response': response.text[:200] if response.text else 'No response'
                })
                self.log(f"❌ {name} - Expected {expected_status}, got {response.status_code}", "ERROR")
                self.log(f"   Response: {response.text[:200]}", "ERROR")
                return False, {}

        except Exception as e:
            self.failed_tests.append({
                'test': name,
                'error': str(e)
            })
            self.log(f"❌ {name} - Error: {str(e)}", "ERROR")
            return False, {}

    def test_health_check(self):
        """Test basic health endpoints"""
        self.log("=== Testing Health Endpoints ===")
        
        # Test root endpoint
        self.run_test("Root endpoint", "GET", "", 200)
        
        # Test health endpoint
        self.run_test("Health check", "GET", "health", 200)

    def test_user_registration_and_login(self):
        """Test user registration and login for all roles"""
        self.log("=== Testing User Registration & Login ===")
        
        # First test the specific admin login mentioned in the request
        admin_login_data = {
            "email": "admin@cleanflow.de",
            "password": "admin123"
        }
        
        success, response = self.run_test(
            "Login existing admin user",
            "POST",
            "auth/login",
            200,
            data=admin_login_data
        )
        
        if success and 'access_token' in response:
            self.tokens['existing_admin'] = response['access_token']
            self.test_data['existing_admin_user'] = response['user']
            self.log("✅ Existing admin user login successful")
        
        # Test data for different roles
        users = [
            {
                "name": "Admin User",
                "email": f"admin_{datetime.now().strftime('%H%M%S')}@test.de",
                "password": "TestPass123!",
                "phone": "+49 123 456789",
                "role": "admin"
            },
            {
                "name": "Office User", 
                "email": f"office_{datetime.now().strftime('%H%M%S')}@test.de",
                "password": "TestPass123!",
                "phone": "+49 123 456790",
                "role": "office"
            },
            {
                "name": "Cleaner User",
                "email": f"cleaner_{datetime.now().strftime('%H%M%S')}@test.de", 
                "password": "TestPass123!",
                "phone": "+49 123 456791",
                "role": "cleaner"
            }
        ]
        
        for user_data in users:
            # Test registration
            success, response = self.run_test(
                f"Register {user_data['role']} user",
                "POST",
                "auth/register",
                200,
                data=user_data
            )
            
            if success and 'access_token' in response:
                self.tokens[user_data['role']] = response['access_token']
                self.test_data[f"{user_data['role']}_user"] = response['user']
                self.log(f"✅ {user_data['role']} user registered and token stored")
                
                # Test login with same credentials
                login_success, login_response = self.run_test(
                    f"Login {user_data['role']} user",
                    "POST", 
                    "auth/login",
                    200,
                    data={
                        "email": user_data['email'],
                        "password": user_data['password']
                    }
                )
                
                if login_success:
                    self.log(f"✅ {user_data['role']} user login successful")
            else:
                self.log(f"❌ Failed to register {user_data['role']} user", "ERROR")

        # Test /auth/me endpoint
        for role in ['existing_admin', 'admin', 'office', 'cleaner']:
            if role in self.tokens:
                self.run_test(
                    f"Get {role} user profile",
                    "GET",
                    "auth/me", 
                    200,
                    token=self.tokens[role]
                )

    def test_customer_management(self):
        """Test customer CRUD operations"""
        self.log("=== Testing Customer Management ===")
        
        # Use existing admin token if available, otherwise use newly created admin
        admin_token = None
        if 'existing_admin' in self.tokens:
            admin_token = self.tokens['existing_admin']
        elif 'admin' in self.tokens:
            admin_token = self.tokens['admin']
        
        if not admin_token:
            self.log("❌ No admin token available for customer tests", "ERROR")
            return
        
        # Create customer
        customer_data = {
            "name": "Test Kunde GmbH",
            "email": "kunde@test.de",
            "phone": "+49 123 456789",
            "address": "Teststraße 123, 12345 Berlin",
            "notes": "Test Kunde für API Tests"
        }
        
        success, response = self.run_test(
            "Create customer",
            "POST",
            "customers",
            200,
            data=customer_data,
            token=admin_token
        )
        
        if success and 'id' in response:
            customer_id = response['id']
            self.test_data['customer'] = response
            
            # Get all customers
            self.run_test(
                "Get all customers",
                "GET", 
                "customers",
                200,
                token=admin_token
            )
            
            # Get specific customer
            self.run_test(
                "Get customer by ID",
                "GET",
                f"customers/{customer_id}",
                200,
                token=admin_token
            )
            
            # Update customer
            update_data = {
                "name": "Updated Test Kunde GmbH",
                "email": "updated@test.de",
                "phone": "+49 987 654321",
                "address": "Updated Straße 456, 54321 Hamburg",
                "notes": "Updated notes"
            }
            
            self.run_test(
                "Update customer",
                "PUT",
                f"customers/{customer_id}",
                200,
                data=update_data,
                token=admin_token
            )

    def test_property_management(self):
        """Test property CRUD operations"""
        self.log("=== Testing Property Management ===")
        
        # Use existing admin token if available, otherwise use newly created admin
        admin_token = None
        if 'existing_admin' in self.tokens:
            admin_token = self.tokens['existing_admin']
        elif 'admin' in self.tokens:
            admin_token = self.tokens['admin']
        
        if not admin_token or 'customer' not in self.test_data:
            self.log("❌ Missing admin token or customer data for property tests", "ERROR")
            return
        customer_id = self.test_data['customer']['id']
        
        # Create property
        property_data = {
            "customer_id": customer_id,
            "name": "Bürogebäude Mitte",
            "address": "Bürostraße 789, 10115 Berlin",
            "rooms": ["Büro 1", "Büro 2", "Küche", "Toilette", "Flur"],
            "notes": "Modernes Bürogebäude mit 5 Räumen"
        }
        
        success, response = self.run_test(
            "Create property",
            "POST",
            "properties",
            200,
            data=property_data,
            token=admin_token
        )
        
        if success and 'id' in response:
            property_id = response['id']
            self.test_data['property'] = response
            
            # Get all properties
            self.run_test(
                "Get all properties",
                "GET",
                "properties", 
                200,
                token=admin_token
            )
            
            # Get specific property
            self.run_test(
                "Get property by ID",
                "GET",
                f"properties/{property_id}",
                200,
                token=admin_token
            )
            
            # Update property
            update_data = {
                "customer_id": customer_id,
                "name": "Updated Bürogebäude",
                "address": "Updated Straße 999, 10115 Berlin",
                "rooms": ["Büro 1", "Büro 2", "Küche", "Toilette", "Flur", "Konferenzraum"],
                "notes": "Updated property notes"
            }
            
            self.run_test(
                "Update property",
                "PUT",
                f"properties/{property_id}",
                200,
                data=update_data,
                token=admin_token
            )

    def test_order_management(self):
        """Test order CRUD operations"""
        self.log("=== Testing Order Management ===")
        
        # Use existing admin token if available, otherwise use newly created admin
        admin_token = None
        if 'existing_admin' in self.tokens:
            admin_token = self.tokens['existing_admin']
        elif 'admin' in self.tokens:
            admin_token = self.tokens['admin']
        
        if (not admin_token or 'property' not in self.test_data or 
            'cleaner_user' not in self.test_data):
            self.log("❌ Missing required data for order tests", "ERROR")
            return
        property_id = self.test_data['property']['id']
        cleaner_id = self.test_data['cleaner_user']['id']
        
        # Create order
        tomorrow = (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d")
        order_data = {
            "property_id": property_id,
            "assigned_to": cleaner_id,
            "scheduled_date": tomorrow,
            "scheduled_time": "09:00",
            "notes": "Wöchentliche Reinigung",
            "recurring": True,
            "recurring_interval": "weekly"
        }
        
        success, response = self.run_test(
            "Create order",
            "POST",
            "orders",
            200,
            data=order_data,
            token=admin_token
        )
        
        if success and 'id' in response:
            order_id = response['id']
            self.test_data['order'] = response
            
            # Get all orders
            self.run_test(
                "Get all orders",
                "GET",
                "orders",
                200,
                token=admin_token
            )
            
            # Get today's orders
            self.run_test(
                "Get today's orders",
                "GET",
                "orders/today",
                200,
                token=admin_token
            )
            
            # Get specific order
            self.run_test(
                "Get order by ID",
                "GET",
                f"orders/{order_id}",
                200,
                token=admin_token
            )
            
            # Update order
            update_data = {
                "scheduled_time": "10:00",
                "notes": "Updated: Wöchentliche Reinigung am Vormittag",
                "status": "in_progress"
            }
            
            self.run_test(
                "Update order",
                "PUT",
                f"orders/{order_id}",
                200,
                data=update_data,
                token=admin_token
            )

    def test_checklist_functionality(self):
        """Test checklist operations"""
        self.log("=== Testing Checklist Functionality ===")
        
        if 'cleaner' not in self.tokens or 'order' not in self.test_data:
            self.log("❌ Missing cleaner token or order data for checklist tests", "ERROR")
            return
            
        cleaner_token = self.tokens['cleaner']
        order_id = self.test_data['order']['id']
        
        # Get checklist by order
        success, response = self.run_test(
            "Get checklist by order",
            "GET",
            f"checklists/order/{order_id}",
            200,
            token=cleaner_token
        )
        
        if success and 'id' in response:
            checklist_id = response['id']
            self.test_data['checklist'] = response
            
            # Update checklist with room progress
            rooms = response.get('rooms', [])
            if rooms:
                # Mark first room as checked
                rooms[0]['is_checked'] = True
                rooms[0]['checked_at'] = datetime.now().isoformat()
                rooms[0]['comment'] = "Raum erfolgreich gereinigt"
                
                update_data = {
                    "rooms": rooms,
                    "status": "in_progress"
                }
                
                self.run_test(
                    "Update checklist progress",
                    "PUT",
                    f"checklists/{checklist_id}",
                    200,
                    data=update_data,
                    token=cleaner_token
                )

    def test_time_tracking(self):
        """Test time entry operations"""
        self.log("=== Testing Time Tracking ===")
        
        if 'cleaner' not in self.tokens or 'order' not in self.test_data:
            self.log("❌ Missing cleaner token or order data for time tracking tests", "ERROR")
            return
            
        cleaner_token = self.tokens['cleaner']
        order_id = self.test_data['order']['id']
        
        # Start time entry
        success, response = self.run_test(
            "Start time tracking",
            "POST",
            "time-entries/start",
            200,
            data={"order_id": order_id},
            token=cleaner_token
        )
        
        if success:
            # Get active time entry
            self.run_test(
                "Get active time entry",
                "GET",
                "time-entries/active",
                200,
                token=cleaner_token
            )
            
            # Get all time entries
            self.run_test(
                "Get all time entries",
                "GET",
                "time-entries",
                200,
                token=cleaner_token
            )
            
            # Stop time entry
            self.run_test(
                "Stop time tracking",
                "POST",
                "time-entries/stop",
                200,
                token=cleaner_token
            )

    def test_invoice_management(self):
        """Test invoice CRUD operations"""
        self.log("=== Testing Invoice Management ===")
        
        if ('admin' not in self.tokens or 'customer' not in self.test_data or 
            'order' not in self.test_data):
            self.log("❌ Missing required data for invoice tests", "ERROR")
            return
            
        admin_token = self.tokens['admin']
        customer_id = self.test_data['customer']['id']
        order_id = self.test_data['order']['id']
        
        # Create invoice
        invoice_data = {
            "customer_id": customer_id,
            "order_ids": [order_id],
            "amount": 150.00,
            "due_date": (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d"),
            "notes": "Rechnung für wöchentliche Reinigung"
        }
        
        success, response = self.run_test(
            "Create invoice",
            "POST",
            "invoices",
            200,
            data=invoice_data,
            token=admin_token
        )
        
        if success and 'id' in response:
            invoice_id = response['id']
            self.test_data['invoice'] = response
            
            # Get all invoices
            self.run_test(
                "Get all invoices",
                "GET",
                "invoices",
                200,
                token=admin_token
            )
            
            # Get pending invoices
            self.run_test(
                "Get pending invoices",
                "GET",
                "invoices",
                200,
                params={"status": "pending"},
                token=admin_token
            )
            
            # Mark invoice as paid
            self.run_test(
                "Mark invoice as paid",
                "PUT",
                f"invoices/{invoice_id}/pay",
                200,
                token=admin_token
            )

    def test_dashboard_stats(self):
        """Test dashboard statistics"""
        self.log("=== Testing Dashboard Stats ===")
        
        if 'admin' not in self.tokens:
            self.log("❌ No admin token available for dashboard tests", "ERROR")
            return
            
        admin_token = self.tokens['admin']
        
        # Get dashboard stats
        self.run_test(
            "Get dashboard statistics",
            "GET",
            "dashboard/stats",
            200,
            token=admin_token
        )

    def test_user_management(self):
        """Test user management operations"""
        self.log("=== Testing User Management ===")
        
        if 'admin' not in self.tokens:
            self.log("❌ No admin token available for user management tests", "ERROR")
            return
            
        admin_token = self.tokens['admin']
        
        # Get all users
        self.run_test(
            "Get all users",
            "GET",
            "users",
            200,
            token=admin_token
        )
        
        # Get cleaners only
        self.run_test(
            "Get cleaner users",
            "GET",
            "users/cleaners",
            200,
            token=admin_token
        )

    def test_notifications(self):
        """Test notification operations"""
        self.log("=== Testing Notifications ===")
        
        if 'cleaner' not in self.tokens:
            self.log("❌ No cleaner token available for notification tests", "ERROR")
            return
            
        cleaner_token = self.tokens['cleaner']
        
        # Get notifications
        self.run_test(
            "Get user notifications",
            "GET",
            "notifications",
            200,
            token=cleaner_token
        )
        
        # Mark all notifications as read
        self.run_test(
            "Mark all notifications as read",
            "PUT",
            "notifications/read-all",
            200,
            token=cleaner_token
        )

    def test_ai_chat(self):
        """Test AI chat functionality"""
        self.log("=== Testing AI Chat ===")
        
        # Test basic chat message
        chat_data = {
            "message": "Hallo, ich brauche Informationen über Büroreinigung. Was kostet das?"
        }
        
        success, response = self.run_test(
            "AI Chat - Basic message",
            "POST",
            "ai/chat",
            200,
            data=chat_data
        )
        
        if success and 'conversation_id' in response:
            conversation_id = response['conversation_id']
            self.test_data['conversation_id'] = conversation_id
            
            # Test follow-up message with conversation ID
            followup_data = {
                "message": "Wie groß ist mein Büro? Es hat etwa 100 Quadratmeter.",
                "conversation_id": conversation_id
            }
            
            self.run_test(
                "AI Chat - Follow-up message",
                "POST",
                "ai/chat",
                200,
                data=followup_data
            )

    def test_ai_cleaning_analysis(self):
        """Test AI cleaning analysis functionality"""
        self.log("=== Testing AI Cleaning Analysis ===")
        
        # Create a simple base64 test image (1x1 pixel PNG)
        test_image_base64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
        
        analysis_data = {
            "images": [test_image_base64],
            "additional_info": "Büroräume mit normaler Verschmutzung",
            "cleaning_frequency": "1x_weekly",
            "cleaning_tasks": ["Bodenreinigung", "Staubwischen", "Müllentsorgung"]
        }
        
        success, response = self.run_test(
            "AI Cleaning Analysis",
            "POST",
            "ai/analyze-cleaning",
            200,
            data=analysis_data
        )
        
        if success and 'analysis_id' in response:
            self.test_data['analysis_id'] = response['analysis_id']
            self.log(f"✅ Analysis completed with ID: {response['analysis_id']}")
            
            # Test creating quote from analysis
            if 'admin' in self.tokens:
                quote_data = {
                    "analysis_id": response['analysis_id'],
                    "customer_name": "Test Kunde für AI Analyse",
                    "customer_email": "ai-test@example.com",
                    "customer_phone": "+49 123 456789",
                    "notes": "Angebot basierend auf AI Analyse"
                }
                
                self.run_test(
                    "Create quote from AI analysis",
                    "POST",
                    "ai/create-quote",
                    200,
                    data=quote_data,
                    token=self.tokens['admin']
                )

    def test_ai_quality_control(self):
        """Test AI quality control functionality"""
        self.log("=== Testing AI Quality Control ===")
        
        if 'cleaner' not in self.tokens:
            self.log("❌ No cleaner token available for quality control tests", "ERROR")
            return
        
        # Create test images (1x1 pixel PNG)
        test_image_base64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
        
        qc_data = {
            "before_images": [test_image_base64],
            "after_images": [test_image_base64],
            "checklist_items": ["Boden gereinigt", "Müll entsorgt", "Oberflächen gewischt"]
        }
        
        success, response = self.run_test(
            "AI Quality Control",
            "POST",
            "ai/quality-control",
            200,
            data=qc_data,
            token=self.tokens['cleaner']
        )
        
        if success and 'qc_id' in response:
            self.test_data['qc_id'] = response['qc_id']
            self.log(f"✅ Quality control completed with ID: {response['qc_id']}")

    def test_marketplace_functionality(self):
        """Test marketplace company registration and service requests"""
        self.log("=== Testing Marketplace Functionality ===")
        
        # Test company registration
        company_data = {
            "company_name": "Test Reinigungsfirma GmbH",
            "email": f"firma_{datetime.now().strftime('%H%M%S')}@test.de",
            "phone": "+49 123 456789",
            "address": "Firmenstraße 123, 12345 Berlin",
            "service_areas": ["Berlin", "Potsdam"],
            "services": ["Büroreinigung", "Fensterreinigung", "Grundreinigung"],
            "description": "Professionelle Reinigungsdienstleistungen seit 2020"
        }
        
        success, response = self.run_test(
            "Register marketplace company",
            "POST",
            "marketplace/register-company",
            200,
            data=company_data
        )
        
        if success and 'id' in response:
            company_id = response['id']
            self.test_data['company_id'] = company_id
            
            # Test listing companies
            self.run_test(
                "List marketplace companies",
                "GET",
                "marketplace/companies",
                200
            )
            
            # Test service request
            service_request_data = {
                "location": "Berlin",
                "services": ["Büroreinigung"],
                "area_sqm": 150.0,
                "preferred_date": (datetime.now() + timedelta(days=7)).strftime("%Y-%m-%d"),
                "contact_name": "Max Mustermann",
                "contact_email": "max@example.com",
                "contact_phone": "+49 987 654321",
                "notes": "Wöchentliche Büroreinigung gewünscht"
            }
            
            success, response = self.run_test(
                "Create service request",
                "POST",
                "marketplace/request-service",
                200,
                data=service_request_data
            )
            
            if success and 'request_id' in response:
                self.log(f"✅ Service request created with ID: {response['request_id']}")

    def test_quotes_management(self):
        """Test quotes management"""
        self.log("=== Testing Quotes Management ===")
        
        if 'admin' not in self.tokens:
            self.log("❌ No admin token available for quotes tests", "ERROR")
            return
            
        admin_token = self.tokens['admin']
        
        # Get all quotes
        self.run_test(
            "Get all quotes",
            "GET",
            "quotes",
            200,
            token=admin_token
        )
        
        # Get pending quotes
        self.run_test(
            "Get pending quotes",
            "GET",
            "quotes",
            200,
            params={"status": "pending"},
            token=admin_token
        )

    def run_all_tests(self):
        """Run all test suites"""
        self.log("🚀 Starting CleanFlow API Tests")
        self.log(f"Testing against: {self.base_url}")
        
        try:
            # Run test suites in order
            self.test_health_check()
            self.test_user_registration_and_login()
            self.test_customer_management()
            self.test_property_management()
            self.test_order_management()
            self.test_checklist_functionality()
            self.test_time_tracking()
            self.test_invoice_management()
            self.test_dashboard_stats()
            self.test_user_management()
            self.test_notifications()
            
            # NEW AI FEATURE TESTS
            self.test_ai_chat()
            self.test_ai_cleaning_analysis()
            self.test_ai_quality_control()
            self.test_marketplace_functionality()
            self.test_quotes_management()
            
        except Exception as e:
            self.log(f"❌ Test suite failed with error: {str(e)}", "ERROR")
        
        # Print summary
        self.print_summary()
        
        return self.tests_passed == self.tests_run

    def print_summary(self):
        """Print test results summary"""
        self.log("=" * 50)
        self.log("📊 TEST SUMMARY")
        self.log("=" * 50)
        self.log(f"Total tests run: {self.tests_run}")
        self.log(f"Tests passed: {self.tests_passed}")
        self.log(f"Tests failed: {len(self.failed_tests)}")
        self.log(f"Success rate: {(self.tests_passed/self.tests_run*100):.1f}%" if self.tests_run > 0 else "0%")
        
        if self.failed_tests:
            self.log("\n❌ FAILED TESTS:")
            for failure in self.failed_tests:
                self.log(f"  - {failure['test']}")
                if 'expected' in failure:
                    self.log(f"    Expected: {failure['expected']}, Got: {failure['actual']}")
                if 'error' in failure:
                    self.log(f"    Error: {failure['error']}")
                if 'response' in failure:
                    self.log(f"    Response: {failure['response']}")
        
        self.log("=" * 50)

def main():
    """Main test runner"""
    tester = CleanFlowAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())