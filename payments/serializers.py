from rest_framework import serializers
from .models import Payment
from orderes.serializers import OrderSerializer

class PaymentSerializer(serializers.ModelSerializer):
    order_details = OrderSerializer(source='order', read_only=True)
    
    class Meta:
        model = Payment
        fields = ['id', 'order', 'order_details', 'stripe_payment_intent_id', 
                 'amount', 'status', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']