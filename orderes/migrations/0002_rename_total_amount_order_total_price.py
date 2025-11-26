
from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("orderes", "0001_initial"),
    ]

    operations = [
        migrations.RenameField(
            model_name="order",
            old_name="total_amount",
            new_name="total_price",
        ),
    ]
