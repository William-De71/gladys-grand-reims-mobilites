# Grand Reims Mobilités

## Présentation

Cette intégration amène le **réseau Grand Reims Mobilités** dans Gladys : le tram et les bus de Reims (Grand Reims). Elle donne les **prochains départs, corrigés en temps réel, avec leur retard**, aux arrêts que vous choisissez (trois dans le formulaire, jusqu’à 10 de plus avec un bouton), filtrés par ligne et par direction. Chaque arrêt devient un appareil à afficher sur un tableau de bord et à utiliser dans des scènes.

Les données viennent de l’**open data officiel du réseau Grand Reims Mobilités** (ex-Citura, Communauté urbaine du Grand Reims, publié par Fluo Grand Est) sous Licence Ouverte 2.0 (Etalab) : ni compte ni clé. Les **horaires** (GTFS) sont redemandés une fois par jour, téléchargés seulement s’ils ont changé, et gardés par l’intégration. Le **temps réel** (GTFS-RT) de tout le réseau est lu en **une seule requête pour tous les arrêts suivis**, chaque minute par défaut (toutes les 10 minutes quand aucun arrêt n’annonce rien dans la demi-heure, la nuit).

Grand Reims Mobilités donne l’**heure estimée de son tram et de ses bus pour l’heure à venir** : ces départs ont leur heure estimée et leur retard. Les autres sont les **horaires théoriques**, marqués « (théorique) ». Les **courses supprimées** et les **arrêts non desservis** (déviations) sont signalés ; un tram ou un bus déjà passé n’est plus annoncé, même s’il était en avance.

Grand Reims Mobilités ne publie **pas d’info trafic** dans son open data (ni alertes, ni travaux, ni déviations annoncées) : l’intégration n’en montre donc pas. Les messages de perturbation restent sur [grandreims-mobilites.fr](https://www.grandreims-mobilites.fr/).

C’est une intégration **cloud** : elle contacte `api.grandest2.cityway.fr` (horaires, la plateforme open data de la Région Grand Est) et `proxy.transport.data.gouv.fr` (temps réel). Rien d’autre ne quitte votre réseau.

## Prérequis

- Gladys Assistant 5.3.0 ou plus récent.
- Rien d’autre : l’open data de Grand Reims Mobilités ne demande ni compte ni clé.

## Configuration

| Champ                 | Quoi saisir                                                                                                                       |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Arrêt 1, 2, 3         | Le nom de l’arrêt tel qu’écrit dessus (« Opéra-Cathédrale », « Gare Centre ») ou l’identifiant d’un quai (« 596 »).               |
| Ligne                 | Seulement cette ligne : « tram », « U1 », « O2 », « 20 » ou « C ». Vide : toutes les lignes de l’arrêt.                           |
| Direction             | Seulement les destinations qui contiennent ces mots : « Hôpital Debré », « Neufchâtel \| Gare Champ. TGV ». Vide : les deux sens. |
| Lecture du temps réel | Toutes les 30 secondes, chaque minute, toutes les 2 minutes ou toutes les 5 minutes.                                              |
| Langue des textes     | Noms des appareils, résumés et sorties des scènes. Les noms d’arrêts et les destinations restent en français.                     |

Un arrêt réunit les quais d’un même nom au même endroit : « Gare Centre » donne les deux sens du tram et les bus de tous les quais. Le bouton **Chercher un arrêt** donne les arrêts qui contiennent quelques mots, avec les identifiants de leurs quais et leurs lignes (« Comédie [146, 147, 149, 150] → TRAM, U1, U7, U8 »). Quelques mots suffisent quand un seul arrêt les contient. **Tester la connexion** redemande les horaires et lit aussitôt chaque arrêt.

Une ligne s’écrit comme sur le véhicule : « tram » (une seule ligne pour le tronc commun et les deux branches, vers Hôpital Debré ou Gare Champagne TGV), « U1 » à « U8 », « 20 » à « 25 », « O1 » et « O2 », « C » (la navette du centre-ville), « E1 » à « E7 » (express), « S1 » et « S2 » (scolaires). Les noms d’arrêts arrivent en capitales dans l’open data : l’intégration les écrit en minuscules et rend leurs accents aux mots courants (« Hôpital Debré »), mais quelques noms propres restent sans (« Saint-Andre ») ; saisissez-les avec ou sans accents.

Plus d’arrêts que les trois du formulaire (domicile, travail, école…) : **Ajouter un arrêt** prend les trois mêmes champs — arrêt, ligne, direction — et suit jusqu’à 10 arrêts de plus. **Lister les arrêts** montre tous les arrêts suivis, numérotés ; **Retirer un arrêt** prend ce numéro (ou le nom). Les arrêts ajoutés sont gardés dans la configuration de Gladys, donc dans ses sauvegardes.

## Utilisation

### Appareils

Dans l’onglet **Découvrir**, créez les appareils voulus : **Grand Reims Mobilités \<arrêt\>**, avec le prochain départ en texte (« TRAM → Hôpital Debré · 3 min (+2 min de retard) »), l’attente du prochain départ et du suivant (minutes), et le retard du prochain (minutes, publié seulement quand il est suivi en temps réel).

La nuit, sans départ dans les trois heures, l’appareil donne le premier départ du matin.

### Widget du tableau de bord

![Le widget des départs Grand Reims Mobilités à l’arrêt Gare Centre (illustration générée, pas une capture d’écran)](https://raw.githubusercontent.com/William-De71/gladys-grand-reims-mobilites/main/docs/assets/widgets.fr.png)

**Départs à Reims** : les prochains départs d’un arrêt, en compact. Une ligne par ligne et destination, avec ses deux prochains départs, chacun avec son unité (« 2 min · 17 min » ; l’heure au-delà d’une heure d’attente : « 23:55 · 00:05 »). Un départ d’un autre jour donne son jour (« demain 05:30 ») et s’affiche alors seul. Les courses supprimées dans l’heure et les arrêts non desservis sont affichés (« 7 min · supprimé 18:58 · 22 min ») et passent la ligne en orange, comme un retard de 5 minutes ou plus. Quand une ligne est trop longue, le départ d’après part en premier, puis les suppressions : le prochain départ reste toujours. Le réglage **Trajets affichés** fixe le nombre de lignes. Choisissez un arrêt suivi, ou saisissez n’importe quel arrêt (et une ligne) dans les réglages du widget. Avec **Plusieurs arrêts**, un widget montre plusieurs appareils d’arrêt : ceux d’un même arrêt sont réunis sous son nom ; pour des arrêts différents, chaque arrêt commence par une ligne à son nom.

### Scènes

Déclencheurs, une fois par changement (la première lecture sert seulement de référence) :

- **Grand Reims Mobilités : départ bientôt** : un départ d’un arrêt suivi part dans 2, 3, 5, 10, 15 ou 20 minutes, compté sur son estimation en temps réel.
- **Grand Reims Mobilités : départ supprimé** : une course de l’heure à venir d’un arrêt suivi est supprimée, ou ne dessert pas l’arrêt (déviation).

Chacun donne une phrase toute prête, `{{triggerEvent.data.summary}}`, et ses valeurs (ligne, destination, heure, retard…). L’action **Grand Reims Mobilités : prochains départs** renvoie le même genre de valeurs, à mettre dans un message ou à tester dans une condition.

Exemples :

- Quand le tram vers Hôpital Debré part d’Opéra-Cathédrale dans 10 minutes → passer la lampe de l’entrée en vert.
- Quand un départ de votre arrêt est supprimé → envoyer le résumé sur votre téléphone avant de partir.
- Chaque jour de semaine à 7 h 30 → lire les prochains départs de votre arrêt et les faire annoncer par l’enceinte de la cuisine.

### Transport

Cloud uniquement : les données viennent d’internet. Les horaires une fois par jour, le temps réel de tout le réseau en une requête.

## Dépannage

- **« Inconnu ou ambigu »** : utilisez **Chercher un arrêt**, puis copiez le nom exact ou un identifiant de quai ; pour une ligne, son nom comme sur le véhicule (« tram », « U4 », « 20 », « C »).
- **« (théorique) » après un départ** : la course n’est pas suivie en temps réel (Grand Reims Mobilités n’envoie que l’heure à venir) ; l’heure est celle des horaires.
- **Aucun départ dans la direction saisie** : les destinations sont les derniers arrêts des courses, parfois abrégés par Grand Reims Mobilités (« Hôpital Debré », « Neufchâtel », « Gare Champ. TGV », « C.C. Cernay ») ; videz la direction pour toutes les voir.
- **Pas d’info trafic** : Grand Reims Mobilités ne la publie pas dans son open data ; consultez grandreims-mobilites.fr.
- **« L’open data du réseau Grand Reims Mobilités ne répond pas »** : l’intégration réessaie à chaque lecture ; en attendant, les départs viennent des horaires gardés.
- **Pour signaler un problème** : appuyez sur **Diagnostic**, puis copiez les lignes commençant par « Grand Reims Mobilités diagnostic » de l’onglet Journaux dans une issue GitHub ou une réponse sur le forum, avec les versions de Gladys et de l’intégration.
