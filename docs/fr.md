# Prana

Pilotez votre ventilation double flux Prana depuis Gladys, en local : vitesses des ventilateurs, modes, température, humidité, CO2, COV et pression. Ni compte ni cloud : l'intégration parle directement à l'unité sur votre réseau domestique.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le magasin des intégrations externes.
2. Cherchez **Prana** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

1. Donnez une adresse IP fixe à votre unité Prana dans votre box.
2. Ouvrez l'onglet **Configuration**, saisissez l'**adresse IP** et enregistrez.
3. Utilisez **Tester la connexion** pour vérifier que l'unité répond.
4. Facultatif : l'**intervalle de rafraîchissement** (une minute minimum) et le **seuil d'alerte CO2** (1000 ppm par défaut).

## Utilisation

Ouvrez l'onglet **Découverte** et ajoutez l'unité. Elle apporte :

- les vitesses des ventilateurs de **soufflage** et d'**extraction** (0 éteint un ventilateur) ;
- les modes **Auto**, **Auto+**, **Hiver**, **Nuit**, **Boost**, **Chauffage** et **Ventilateurs liés** (une Prana Neo n'a ni Boost ni Chauffage) ;
- la **luminosité de l'afficheur** (0 à 6) ;
- les capteurs de votre modèle : température intérieure et extérieure, humidité, CO2, COV et pression de l'air.

## Scènes et tableaux de bord

**Déclencheurs** : _Seuil de CO2 dépassé_ (une seule fois quand le niveau franchit le seuil de la configuration), _Mode modifié_ (télécommande, appli ou unité ; filtre par mode) et _Unité injoignable_.

**Actions** : _Régler un mode_, _Régler la vitesse_ (soufflage, extraction ou les deux) et _Lire l'unité maintenant_, qui renvoie CO2, température et humidité aux actions suivantes de la scène.

**Widget** : _Ventilation Prana_ affiche en direct CO2, température et humidité, la connexion et les vitesses, avec des boutons Nuit et Boost.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-prana/issues).
