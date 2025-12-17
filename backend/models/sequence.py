class Sequence:
    def __init__(self, id=None, starting_number=None, continuous=None, monthly=None, weekly=None, name=None, created_at=None):
        self.id = id
        self.starting_number = starting_number
        self.continuous = continuous
        self.monthly = monthly
        self.weekly = weekly
        self.name = name
        self.created_at = created_at

    def to_dict(self):
        return {
            'id': self.id,
            'starting_number': self.starting_number,
            'continuous': self.continuous,
            'monthly': self.monthly,
            'weekly': self.weekly,
            'name': self.name,
            'created_at': self.created_at
        }

    @classmethod
    def from_dict(cls, data):
        return cls(
            id=data.get('id'),
            starting_number=data.get('starting_number'),
            continuous=data.get('continuous'),
            monthly=data.get('monthly'),
            weekly=data.get('weekly'),
            name=data.get('name'),
            created_at=data.get('created_at')
        )