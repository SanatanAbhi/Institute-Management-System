from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("centers", "0010_centercoursepurchase")]

    operations = [
        migrations.AlterField(
            model_name="center",
            name="district",
            field=models.CharField(choices=[('PTN', 'Patna'), ('GYA', 'Gaya'), ('MUZ', 'Muzaffarpur'), ('BGP', 'Bhagalpur'), ('ARI', 'Araria'), ('ARW', 'Arwal'), ('AUR', 'Aurangabad'), ('BAN', 'Banka'), ('BEG', 'Begusarai'), ('BHO', 'Bhojpur'), ('BUX', 'Buxar'), ('DAR', 'Darbhanga'), ('ECH', 'East Champaran'), ('GOP', 'Gopalganj'), ('JAM', 'Jamui'), ('JEH', 'Jehanabad'), ('KAI', 'Kaimur'), ('KAT', 'Katihar'), ('KHG', 'Khagaria'), ('KIS', 'Kishanganj'), ('LAK', 'Lakhisarai'), ('MAD', 'Madhubani'), ('MDP', 'Madhepura'), ('MUN', 'Munger'), ('NAL', 'Nalanda'), ('NAW', 'Nawada'), ('PUR', 'Purnia'), ('ROH', 'Rohtas'), ('SAH', 'Saharsa'), ('SAM', 'Samastipur'), ('SAR', 'Saran'), ('SHE', 'Sheikhpura'), ('SHI', 'Sheohar'), ('SIT', 'Sitamarhi'), ('SIW', 'Siwan'), ('SUP', 'Supaul'), ('VAI', 'Vaishali'), ('WCH', 'West Champaran')], max_length=10),
        ),
    ]
