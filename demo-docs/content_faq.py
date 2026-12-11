"""FAQ clients NovaDesk — Nova Systems SARL (entièrement fictif). Partie A en français, Part B in English."""

TITLE = "FAQ Clients — NovaDesk by Nova Systems"
SHORT = "FAQ Clients / Customer FAQ"
META = "Mise à jour / Updated: 15 janvier 2026 — Service Clients Nova Systems"

SECTIONS = [
    ("Partie A — Questions fréquentes (Français)", [
        "NovaDesk est la plateforme de gestion de la relation client et du support éditée par Nova Systems SARL. Cette FAQ répond aux questions les plus fréquentes de nos clients sur les abonnements, la facturation et le support. The English part (Part B) covers refunds, data privacy and account deletion.",
    ]),
    ("1. Abonnements et tarifs", [
        "1.1 Quelles sont les offres disponibles ? NovaDesk propose trois formules. Starter : 49 TND HT par mois, jusqu'à 5 utilisateurs et 10 Go de stockage. Business : 149 TND HT par mois, jusqu'à 25 utilisateurs, 100 Go de stockage, accès à l'API et aux automatisations. Enterprise : sur devis, à partir de 990 TND HT par mois, utilisateurs illimités, authentification unique (SSO), gestionnaire de compte dédié et SLA de 99,9 %.",
        "1.2 Existe-t-il une remise pour un paiement annuel ? Oui. Le paiement annuel donne droit à une remise de 15 % sur le prix mensuel de la formule choisie. La remise s'applique dès la première facture annuelle.",
        "1.3 Puis-je essayer NovaDesk gratuitement ? Oui. Un essai gratuit de 14 jours de la formule Business est proposé sans carte bancaire. À la fin de l'essai, le compte passe automatiquement en lecture seule tant qu'aucune formule n'a été choisie ; les données sont conservées 30 jours.",
        "1.4 Puis-je changer de formule ? Vous pouvez passer à une formule supérieure à tout moment : la différence est facturée au prorata des jours restants. Le passage à une formule inférieure prend effet au début de la période de facturation suivante.",
        "1.5 Qu'est-ce qu'un utilisateur supplémentaire ? Au-delà du nombre d'utilisateurs inclus, chaque utilisateur supplémentaire est facturé 9 TND HT par mois en Starter et 6 TND HT par mois en Business.",
    ]),
    ("2. Facturation et paiement", [
        "2.1 Quand suis-je facturé ? Les abonnements mensuels sont facturés le 1er de chaque mois, à terme à échoir. Les abonnements annuels sont facturés en une fois à la date de souscription. Les factures sont disponibles dans Paramètres > Facturation et envoyées par courriel.",
        "2.2 Quels moyens de paiement acceptez-vous ? Carte bancaire (Visa, Mastercard, carte nationale), virement bancaire et, pour la formule Enterprise uniquement, chèque. Le prélèvement automatique est disponible pour les clients domiciliés en Tunisie.",
        "2.3 Les prix incluent-ils la TVA ? Non, les prix sont indiqués hors taxes. La TVA au taux de 19 % est ajoutée sur la facture pour les clients établis en Tunisie.",
        "2.4 Que se passe-t-il en cas de paiement refusé ? Nous réessayons le paiement automatiquement après 3 jours puis après 7 jours et vous prévenons par courriel. Sans régularisation 15 jours après l'échéance, le compte est suspendu (lecture seule) jusqu'au paiement.",
    ]),
    ("3. Support client et niveaux de service (SLA)", [
        "3.1 Quelles sont les heures du support ? Le support client est ouvert du lundi au vendredi de 8h00 à 18h00 et le samedi de 9h00 à 13h00 (heure de Tunis), hors jours fériés. Les clients Enterprise disposent en plus d'une astreinte 24 h/24 et 7 j/7 pour les incidents critiques.",
        "3.2 Comment contacter le support ? Par le chat intégré à NovaDesk, par courriel à support@nova-systems.example ou par téléphone au +216 70 000 000 (numéro fictif) pendant les heures d'ouverture.",
        "3.3 Quels sont les délais de première réponse ? Starter : 24 heures ouvrées. Business : 8 heures ouvrées. Enterprise : 1 heure pour un incident critique (priorité P1), 4 heures pour un incident majeur (P2) et 1 jour ouvré pour les autres demandes.",
        "3.4 Quelle disponibilité garantissez-vous ? La plateforme vise une disponibilité mensuelle de 99,5 % pour les formules Starter et Business et garantit contractuellement 99,9 % pour la formule Enterprise. Les maintenances planifiées sont annoncées 72 heures à l'avance et réalisées entre 22h00 et 6h00.",
        "3.5 Que se passe-t-il si la disponibilité n'est pas respectée ? Les clients Enterprise reçoivent un avoir de 10 % de la redevance mensuelle pour une disponibilité comprise entre 99,0 % et 99,9 %, et de 25 % en dessous de 99,0 %. La demande d'avoir doit être faite dans les 30 jours suivant la fin du mois concerné.",
    ]),
    ("Part B — Frequently asked questions (English)", [
        "This part answers our international customers' most frequent questions about refunds, data privacy and account deletion. In case of difference between the French and English versions, the French version prevails.",
    ]),
    ("4. Refund policy", [
        "4.1 Can I get a refund? Annual subscriptions come with a 30-day money-back guarantee: if you cancel within 30 days of your first annual payment, you receive a full refund. After 30 days, annual subscriptions are not refundable, but you keep access until the end of the paid year.",
        "4.2 What about monthly plans? Monthly plans can be cancelled at any time from Settings > Billing. The current month is not refunded; your plan simply stops at the end of the paid month and you are not charged again.",
        "4.3 How long does a refund take? Approved refunds are processed within 14 business days (remboursement sous 14 jours ouvrables) to the original payment method. Bank transfers to accounts outside Tunisia can take up to 5 additional business days.",
        "4.4 Are there exceptions? Duplicate charges and billing errors are always refunded in full, regardless of the plan. Setup fees, custom development and training days already delivered are not refundable.",
    ]),
    ("5. Data privacy and security", [
        "5.1 Where is my data stored? Customer data is hosted in a Tier III data centre in Tunis, Tunisia. Encrypted backups are replicated to a second data centre in Frankfurt, Germany (European Union).",
        "5.2 How is my data protected? Data is encrypted in transit with TLS 1.3 and at rest with AES-256. Access by Nova Systems staff is limited to support engineers, logged, and only with your permission for a specific ticket.",
        "5.3 Which regulations do you follow? Nova Systems processes personal data in compliance with Tunisian Organic Law no. 2004-63 on the protection of personal data and applies the principles of the EU General Data Protection Regulation (GDPR) for European customers. Nova Systems acts as a data processor; the customer remains the data controller.",
        "5.4 How long do you keep my data? Data is kept for as long as your subscription is active. After cancellation, data remains available for export for 90 days and is then permanently deleted. Backups are kept for 35 days on a rolling basis.",
        "5.5 Do you sell or share my data? No. Nova Systems never sells customer data and never uses it to train artificial-intelligence models. Data is shared only with the sub-processors listed on our website, for hosting and email delivery.",
    ]),
    ("6. Account deletion", [
        "6.1 How do I delete my account? The account owner can request deletion from Settings > Account > Delete account, or by writing to privacy@nova-systems.example from the owner's email address.",
        "6.2 Is deletion immediate? No. A 7-day grace period applies, during which the request can be cancelled. After the grace period, all data is permanently deleted from production systems within 30 days, and from backups within the following 35 days.",
        "6.3 Can I export my data first? Yes. Before deletion, you can export all your tickets, contacts and attachments in CSV or JSON format from Settings > Data export. Exports remain downloadable for 7 days.",
        "6.4 What happens to my subscription? Deleting the account cancels the subscription. The refund rules of section 4 apply to any remaining paid period.",
    ]),
]
