from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
import stripe
from django.conf import settings
from .models import Payment
from orderes.models import Order
from .serializers import PaymentSerializer

stripe.api_key = settings.STRIPE_SECRET_KEY

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_payment_intent(request, order_id):
    try:
        order = Order.objects.get(id=order_id, user=request.user)
        
        # Create Stripe Payment Intent
        intent = stripe.PaymentIntent.create(
            amount=int(order.total_price * 100),  
            currency='usd',
            metadata={'order_id': order.id}
        )
        
        # Create or update Payment record
        payment, created = Payment.objects.get_or_create(
            order=order,
            defaults={
                'stripe_payment_intent_id': intent.id,
                'amount': order.total_price, 
                'status': 'pending'
            }
        )
        
        if not created:
            payment.stripe_payment_intent_id = intent.id
            payment.status = 'pending'
            payment.save()
        
        return Response({
            'client_secret': intent.client_secret,
            'payment_intent_id': intent.id
        })
        
    except Order.DoesNotExist:
        return Response({'error': 'Order not found'}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

@api_view(['POST'])
def stripe_webhook(request):
    payload = request.body
    sig_header = request.META.get('HTTP_STRIPE_SIGNATURE')
    
    try:
        event = stripe.Webhook.construct_event(
            payload, sig_header, settings.STRIPE_WEBHOOK_SECRET
        )
    except ValueError as e:
        return Response({'error': 'Invalid payload'}, status=400)
    except stripe.error.SignatureVerificationError as e:
        return Response({'error': 'Invalid signature'}, status=400)
    
    # Handle payment intent events
    if event['type'] == 'payment_intent.succeeded':
        payment_intent = event['data']['object']
        handle_payment_success(payment_intent)
    elif event['type'] == 'payment_intent.payment_failed':
        payment_intent = event['data']['object']
        handle_payment_failed(payment_intent)
    
    return Response({'success': True})

def handle_payment_success(payment_intent):
    try:
        payment = Payment.objects.get(
            stripe_payment_intent_id=payment_intent['id']
        )
        payment.status = 'completed'
        payment.save()
        
        # Update order status
        order = payment.order
        order.status = 'processing'
        order.save()
    except Payment.DoesNotExist:
        pass

def handle_payment_failed(payment_intent):
    try:
        payment = Payment.objects.get(
            stripe_payment_intent_id=payment_intent['id']
        )
        payment.status = 'failed'
        payment.save()
    except Payment.DoesNotExist:
        pass