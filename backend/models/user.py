class User:
    def __init__(self, id=None, username=None, password=None, email=None, role=None, created_at=None):
        self.id = id
        self.username = username
        self.password = password  # Note: In practice, this should be hashed
        self.email = email
        self.role = role
        self.created_at = created_at

    def to_dict(self):
        return {
            'id': self.id,
            'username': self.username,
            'email': self.email,
            'role': self.role,
            'created_at': self.created_at
        }

    @classmethod
    def from_dict(cls, data):
        return cls(
            id=data.get('id'),
            username=data.get('username'),
            password=data.get('password'),
            email=data.get('email'),
            role=data.get('role'),
            created_at=data.get('created_at')
        )