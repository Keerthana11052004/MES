from flask import jsonify, request, session
from models.user import User
import pymysql
import os
from datetime import datetime
import hashlib

def init_users_routes(app, get_db_connection, app_prefix=''):
    # If app_prefix is provided, prepend it to all routes
    api_prefix = f"{app_prefix}/api" if app_prefix else "/api"
    
    @app.route(f'{api_prefix}/register', methods=['POST'])
    def register():
        """Register a new user"""
        try:
            data = request.get_json()
            username = data.get('username')
            password = data.get('password')
            
            if not username or not password:
                return jsonify({'error': 'Username and password are required'}), 400
            
            # Hash the password
            hashed_password = hashlib.sha256(password.encode()).hexdigest()
            
            connection = get_db_connection()
            with connection.cursor() as cursor:
                # Check if user already exists
                cursor.execute("SELECT * FROM users WHERE username = %s", (username,))
                existing_user = cursor.fetchone()
                
                if existing_user:
                    connection.close()
                    return jsonify({'error': 'Username already exists'}), 400
                
                # Create new user
                cursor.execute(
                    "INSERT INTO users (username, password, created_at) VALUES (%s, %s, %s)",
                    (username, hashed_password, datetime.now())
                )
                connection.commit()
            connection.close()
            
            return jsonify({'message': 'User registered successfully'}), 201
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    @app.route(f'{api_prefix}/login', methods=['POST'])
    def login():
        """Login user"""
        try:
            data = request.get_json()
            username = data.get('username')
            password = data.get('password')
            
            if not username or not password:
                return jsonify({'error': 'Username and password are required'}), 400
            
            # Hash the password
            hashed_password = hashlib.sha256(password.encode()).hexdigest()
            
            connection = get_db_connection()
            with connection.cursor() as cursor:
                cursor.execute(
                    "SELECT * FROM users WHERE username = %s AND password = %s",
                    (username, hashed_password)
                )
                user_data = cursor.fetchone()
            connection.close()
            
            if not user_data:
                return jsonify({'error': 'Invalid username or password'}), 401
            
            # Store user in session
            session['user_id'] = user_data['id']
            session['username'] = user_data['username']
            session['role'] = user_data['role']
            
            return jsonify({'message': 'Login successful', 'user': {'id': user_data['id'], 'username': user_data['username'], 'role': user_data['role']}})
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    @app.route(f'{api_prefix}/logout', methods=['POST'])
    def logout():
        """Logout user"""
        session.clear()
        return jsonify({'message': 'Logout successful'})

    @app.route(f'{api_prefix}/user', methods=['GET'])
    def get_current_user():
        """Get current logged in user"""
        user_id = session.get('user_id')
        username = session.get('username')
        role = session.get('role')
        
        if not user_id or not username:
            return jsonify({'error': 'Not authenticated'}), 401
        
        return jsonify({'id': user_id, 'username': username, 'role': role})

    @app.route(f'{api_prefix}/users', methods=['GET'])
    def get_users():
        """Get all users"""
        try:
            connection = get_db_connection()
            with connection.cursor() as cursor:
                cursor.execute("SELECT id, username, created_at FROM users")
                users_data = cursor.fetchall()
            connection.close()
            
            return jsonify(users_data)
        except Exception as e:
            return jsonify({'error': str(e)}), 500