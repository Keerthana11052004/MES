from flask import jsonify, request
from models.label import Label
import pymysql
import os
from datetime import datetime

def init_labels_routes(app, get_db_connection, app_prefix=''):
    # If app_prefix is provided, prepend it to all routes
    api_prefix = f"{app_prefix}/api" if app_prefix else "/api"
    
    @app.route(f'{api_prefix}/labels', methods=['GET'])
    def get_labels():
        """Get all labels"""
        try:
            connection = get_db_connection()
            with connection.cursor() as cursor:
                cursor.execute("SELECT * FROM labels")
                labels_data = cursor.fetchall()
            connection.close()
            
            labels = [Label(**label_data) for label_data in labels_data]
            return jsonify([label.to_dict() for label in labels])
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    @app.route(f'{api_prefix}/labels/<int:label_id>', methods=['GET'])
    def get_label(label_id):
        """Get a specific label by ID"""
        try:
            connection = get_db_connection()
            with connection.cursor() as cursor:
                cursor.execute("SELECT * FROM labels WHERE id = %s", (label_id,))
                label_data = cursor.fetchone()
            connection.close()
            
            if not label_data:
                return jsonify({'error': 'Label not found'}), 404
                
            label = Label(**label_data)
            return jsonify(label.to_dict())
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    @app.route(f'{api_prefix}/labels', methods=['POST'])
    def create_label():
        """Create a new label"""
        try:
            data = request.get_json()
            
            # Validate required fields
            required_fields = ['name', 'content']
            for field in required_fields:
                if field not in data:
                    return jsonify({'error': f'Missing required field: {field}'}), 400
            
            connection = get_db_connection()
            with connection.cursor() as cursor:
                cursor.execute(
                    "INSERT INTO labels (name, content, created_at, updated_at) VALUES (%s, %s, %s, %s)",
                    (data['name'], data['content'], datetime.now(), datetime.now())
                )
                label_id = cursor.lastrowid
                connection.commit()
            connection.close()
            
            # Return the created label
            return jsonify({'id': label_id, 'name': data['name'], 'content': data['content']}), 201
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    @app.route(f'{api_prefix}/labels/<int:label_id>', methods=['PUT'])
    def update_label(label_id):
        """Update an existing label"""
        try:
            data = request.get_json()
            
            connection = get_db_connection()
            with connection.cursor() as cursor:
                # Check if label exists
                cursor.execute("SELECT * FROM labels WHERE id = %s", (label_id,))
                existing_label = cursor.fetchone()
                
                if not existing_label:
                    connection.close()
                    return jsonify({'error': 'Label not found'}), 404
                
                # Update the label
                cursor.execute(
                    "UPDATE labels SET name = %s, content = %s, updated_at = %s WHERE id = %s",
                    (data.get('name', existing_label['name']), 
                     data.get('content', existing_label['content']), 
                     datetime.now(), 
                     label_id)
                )
                connection.commit()
            connection.close()
            
            # Return the updated label
            return jsonify({'id': label_id, 'name': data.get('name', existing_label['name']), 'content': data.get('content', existing_label['content'])})
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    @app.route(f'{api_prefix}/labels/<int:label_id>', methods=['DELETE'])
    def delete_label(label_id):
        """Delete a label"""
        try:
            connection = get_db_connection()
            with connection.cursor() as cursor:
                # Check if label exists
                cursor.execute("SELECT * FROM labels WHERE id = %s", (label_id,))
                existing_label = cursor.fetchone()
                
                if not existing_label:
                    connection.close()
                    return jsonify({'error': 'Label not found'}), 404
                
                # Delete the label
                cursor.execute("DELETE FROM labels WHERE id = %s", (label_id,))
                connection.commit()
            connection.close()
            
            return jsonify({'message': 'Label deleted successfully'})
        except Exception as e:
            return jsonify({'error': str(e)}), 500