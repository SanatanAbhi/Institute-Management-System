
from django.db import IntegrityError, transaction
from django.utils import timezone

from .models import WalletTransactionSequence


def generate_transaction_id(*, center, category, year=None):
    """
    Generate a sequential transaction ID for a center,
    transaction category, and year.

    Examples:
        BGP001/WALLET/2026/0001
        BGP001/WALLET/2026/0002

    The sequence update participates in an existing database
    transaction when called from an atomic view.
    """

    # 1. Validate inputs.
    center_code = center.center_code

    if not center_code:
        raise ValueError("Center must have a center code.")

    if not isinstance(category, str) or not category.strip():
        raise ValueError("A valid transaction category is required.")

    category = category.strip().upper()
    year = year if year is not None else timezone.localdate().year

    # 2. Use the current transaction when one exists.
    #    The nested atomic block is a savepoint when called
    #    from a view already decorated with @transaction.atomic.
    with transaction.atomic():
        try:
            sequence = (
                WalletTransactionSequence.objects
                .select_for_update()
                .get(
                    center=center,
                    category=category,
                    year=year,
                )
            )

        except WalletTransactionSequence.DoesNotExist:
            # Create the first sequence row. If another request
            # creates it concurrently, retrieve the existing row.
            try:
                with transaction.atomic():
                    sequence = WalletTransactionSequence.objects.create(
                        center=center,
                        category=category,
                        year=year,
                        last_number=0,
                    )
            except IntegrityError:
                sequence = (
                    WalletTransactionSequence.objects
                    .select_for_update()
                    .get(
                        center=center,
                        category=category,
                        year=year,
                    )
                )

        # 3. Increment and save the sequence.
        sequence.last_number += 1
        sequence.save(update_fields=["last_number"])

        # 4. Return the formatted transaction ID.
        return (
            f"{center_code}/"
            f"{category}/"
            f"{year}/"
            f"{sequence.last_number:04d}"
        )
