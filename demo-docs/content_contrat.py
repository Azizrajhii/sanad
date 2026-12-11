"""Contrat de prestation de services SaaS — Nova Systems SARL / Atlas Logistique SA (entièrement fictif)."""

TITLE = "Contrat de prestation de services SaaS — NovaDesk"
SHORT = "Contrat de service NovaDesk"
META = "Contrat n° NS-2026-014 — signé à Ariana le 20 janvier 2026"

SECTIONS = [
    ("Article 1 — Parties", [
        "Le présent contrat est conclu entre : Nova Systems SARL, société à responsabilité limitée au capital de 50 000 TND, immatriculée au Registre National des Entreprises sous le numéro fictif 1234567A, dont le siège est situé 27 Avenue des Jasmins (adresse fictive), 2088 Ariana, Tunisie, représentée par M. Mehdi Karoui en sa qualité de gérant, ci-après « le Prestataire » ;",
        "et Atlas Logistique SA (société fictive), société anonyme au capital de 400 000 TND, dont le siège est situé Zone industrielle Sud (adresse fictive), 3000 Sfax, Tunisie, représentée par Mme Sonia Trabelsi en sa qualité de directrice générale, ci-après « le Client ». Le Prestataire et le Client sont ensemble désignés « les Parties ».",
    ]),
    ("Article 2 — Définitions", [
        "« Plateforme » désigne le logiciel NovaDesk accessible en ligne en mode SaaS. « Utilisateur » désigne toute personne physique habilitée par le Client à accéder à la Plateforme. « Incident » désigne tout dysfonctionnement reproductible de la Plateforme. « Disponibilité » désigne le pourcentage du temps, mesuré sur un mois civil, pendant lequel la Plateforme est accessible, hors maintenances planifiées. « Jour ouvré » désigne un jour du lundi au vendredi, hors jours fériés en Tunisie.",
    ]),
    ("Article 3 — Objet et périmètre des services", [
        "3.1 Le Prestataire met à la disposition du Client la Plateforme NovaDesk dans sa formule Business pour 60 Utilisateurs nommés, avec 250 Go de stockage, l'accès à l'API et le connecteur avec l'ERP du Client.",
        "3.2 Le Prestataire réalise en outre les prestations initiales suivantes : la migration des données historiques du Client (dans la limite de 200 000 tickets), le paramétrage des flux de travail et une formation de 2 jours pour 12 administrateurs, dispensée dans les locaux du Client à Sfax.",
        "3.3 Sont exclus du périmètre : les développements spécifiques, les interventions sur le système d'information du Client et les formations supplémentaires. Ces prestations font l'objet de devis séparés sur la base d'un tarif de 450 TND HT par jour-homme.",
    ]),
    ("Article 4 — Durée et renouvellement", [
        "4.1 Le contrat prend effet le 1er février 2026 pour une durée initiale de 24 mois.",
        "4.2 À l'issue de la durée initiale, le contrat est renouvelé par tacite reconduction pour des périodes successives de 12 mois, sauf dénonciation par l'une des Parties notifiée par lettre recommandée avec accusé de réception au moins 90 jours avant la date d'échéance.",
    ]),
    ("Article 5 — Prix", [
        "5.1 En contrepartie des services, le Client verse au Prestataire une redevance mensuelle de 4 800 TND HT pour 60 Utilisateurs. Chaque Utilisateur supplémentaire est facturé 80 TND HT par mois.",
        "5.2 Les prestations initiales de l'article 3.2 sont facturées forfaitairement 6 000 TND HT, payables à la signature du contrat.",
        "5.3 La redevance peut être révisée une fois par an, à la date anniversaire du contrat, avec un préavis écrit de 60 jours. L'augmentation ne peut excéder 5 % de la redevance de l'année précédente. Tous les prix s'entendent hors taxes ; la TVA au taux en vigueur (19 %) s'y ajoute.",
    ]),
    ("Article 6 — Conditions de facturation et de paiement", [
        "6.1 La redevance est facturée trimestriellement et d'avance, le premier jour de chaque trimestre civil.",
        "6.2 Les factures sont payables par virement bancaire dans un délai de 30 jours à compter de la date d'émission de la facture. Aucun escompte n'est accordé en cas de paiement anticipé.",
        "6.3 Toute contestation d'une facture doit être formulée par écrit dans les 15 jours suivant sa réception ; la partie non contestée reste payable à l'échéance.",
    ]),
    ("Article 7 — Retard de paiement et pénalités", [
        "7.1 Tout retard de paiement entraîne de plein droit, sans mise en demeure préalable, des pénalités de retard calculées au taux de 1,5 % par mois de retard sur le montant TTC impayé, ainsi qu'une indemnité forfaitaire pour frais de recouvrement de 100 TND par facture.",
        "7.2 En cas de retard supérieur à 45 jours, le Prestataire peut suspendre l'accès à la Plateforme après une mise en demeure restée sans effet pendant 15 jours. La suspension ne dispense pas le Client du paiement des redevances.",
    ]),
    ("Article 8 — Niveaux de service (SLA) et crédits de service", [
        "8.1 Disponibilité. Le Prestataire garantit une Disponibilité mensuelle de la Plateforme de 99,5 %. Les maintenances planifiées, notifiées au moins 72 heures à l'avance, réalisées entre 22h00 et 6h00 et limitées à 8 heures par mois, ne sont pas comptées comme indisponibilité.",
        "8.2 Délais de prise en charge. Le Prestataire prend en charge les Incidents dans les délais suivants : priorité P1 (Plateforme inaccessible) : 1 heure, 24 h/24 et 7 j/7 ; priorité P2 (fonction majeure dégradée) : 4 heures ouvrées ; priorité P3 (autre Incident) : 1 jour ouvré. Le délai de rétablissement d'un Incident P1 est de 8 heures au maximum.",
        "8.3 Crédits de service. Si la Disponibilité mensuelle est inférieure à l'engagement, le Client bénéficie d'un crédit sur la redevance du mois concerné : 5 % pour une Disponibilité comprise entre 99,0 % et 99,5 % ; 10 % entre 98,0 % et 99,0 % ; 20 % en dessous de 98,0 %. Le total des crédits ne peut excéder 30 % de la redevance mensuelle.",
        "8.4 Les crédits de service doivent être demandés par écrit dans les 30 jours suivant la fin du mois concerné. Ils sont imputés sur la facture suivante et constituent la seule indemnisation due au titre de l'indisponibilité.",
    ]),
    ("Article 9 — Obligations du Client", [
        "Le Client s'engage à utiliser la Plateforme conformément à sa documentation, à garder confidentiels les identifiants de ses Utilisateurs, à désigner un interlocuteur technique unique et à signaler tout Incident dans les meilleurs délais par le portail de support. Le Client est seul responsable du contenu des données qu'il saisit sur la Plateforme.",
    ]),
    ("Article 10 — Protection des données personnelles", [
        "10.1 Pour les données personnelles traitées via la Plateforme, le Client agit en qualité de responsable du traitement et le Prestataire en qualité de sous-traitant, conformément à la loi organique n° 2004-63 du 27 juillet 2004.",
        "10.2 Les données sont hébergées en Tunisie. Le Prestataire notifie au Client toute violation de données personnelles dans un délai de 48 heures après en avoir pris connaissance.",
    ]),
    ("Article 11 — Confidentialité", [
        "Chaque Partie s'engage à garder strictement confidentielles les informations de l'autre Partie dont elle a connaissance à l'occasion du contrat et à ne les utiliser que pour son exécution. Cette obligation s'applique pendant toute la durée du contrat et pendant 5 ans après sa fin, quelle qu'en soit la cause. Elle ne s'applique pas aux informations tombées dans le domaine public sans faute de la Partie qui les reçoit.",
    ]),
    ("Article 12 — Propriété intellectuelle", [
        "Le Prestataire reste seul titulaire des droits de propriété intellectuelle sur la Plateforme. Le Client bénéficie d'un droit d'utilisation non exclusif et non transférable pour la durée du contrat. Le Client reste propriétaire de l'ensemble de ses données.",
    ]),
    ("Article 13 — Responsabilité", [
        "13.1 Chaque Partie est responsable des dommages directs causés à l'autre Partie par une faute prouvée dans l'exécution du contrat. Aucune Partie n'est responsable des dommages indirects, tels que la perte de chiffre d'affaires, de clientèle ou d'image.",
        "13.2 La responsabilité totale du Prestataire, toutes causes confondues, est plafonnée au montant hors taxes effectivement payé par le Client au titre du contrat au cours des 12 mois précédant le fait générateur du dommage. Ce plafond ne s'applique pas en cas de faute lourde ou de faute intentionnelle.",
    ]),
    ("Article 14 — Résiliation", [
        "14.1 Résiliation pour convenance. Chacune des Parties peut résilier le contrat à tout moment, sans avoir à justifier d'un motif, moyennant un préavis de 60 jours notifié par lettre recommandée avec accusé de réception. En cas de résiliation par le Client pendant la durée initiale, les redevances restant dues jusqu'à la fin de la durée initiale deviennent exigibles à hauteur de 50 %.",
        "14.2 Résiliation pour manquement. En cas de manquement grave de l'une des Parties à ses obligations, non réparé dans un délai de 30 jours après une mise en demeure par lettre recommandée, l'autre Partie peut résilier le contrat de plein droit, sans préjudice de tous dommages et intérêts.",
        "14.3 Réversibilité. En fin de contrat, quelle qu'en soit la cause, le Prestataire met à disposition du Client l'export complet de ses données dans un format standard (CSV et JSON) dans un délai de 15 jours, puis supprime les données de ses systèmes dans les 90 jours. Une assistance à la réversibilité de 10 jours-homme maximum peut être fournie au tarif de l'article 3.3.",
    ]),
    ("Article 15 — Force majeure", [
        "Aucune des Parties ne peut être tenue responsable d'un manquement résultant d'un cas de force majeure au sens de la jurisprudence tunisienne. Si l'événement dure plus de 60 jours, chaque Partie peut résilier le contrat sans indemnité.",
    ]),
    ("Article 16 — Droit applicable et litiges", [
        "16.1 Le contrat est soumis au droit tunisien.",
        "16.2 En cas de différend, les Parties recherchent d'abord une solution amiable pendant un délai de 30 jours à compter de la notification du différend. À défaut d'accord dans ce délai, le litige est porté devant les tribunaux compétents de Tunis.",
    ]),
    ("Article 17 — Dispositions finales", [
        "Le contrat, ses annexes (Annexe 1 : description de la formule Business ; Annexe 2 : plan de migration) et ses éventuels avenants constituent l'intégralité de l'accord entre les Parties. Toute modification fait l'objet d'un avenant écrit signé par les deux Parties. Fait à Ariana, le 20 janvier 2026, en deux exemplaires originaux. Pour Nova Systems SARL : M. Mehdi Karoui, gérant. Pour Atlas Logistique SA : Mme Sonia Trabelsi, directrice générale.",
    ]),
]
