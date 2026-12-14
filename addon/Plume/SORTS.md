# Chasseur Icônes : liste des sorts

Une icône par sort. Pour la remplacer, dépose ton image dans `Icons/` **avec exactement le nom de fichier indiqué**.

**Format attendu par le jeu**
- TGA 32 bits (avec canal alpha), non compressé ou RLE
- carré, côté en puissance de 2 : 64×64 conseillé (128×128 ou 256×256 marchent aussi)
- prévoir ~8 % de marge : les barres d'action rognent un peu les bords
- après ajout d'un nouveau fichier, **relancer le jeu** (un `/reload` ne suffit pas pour un fichier nouveau)

**Le plus simple : une planche.** Peins plusieurs icônes sur une même image (cases sombres sur fond clair), puis :

```
bun scripts/hunter-icons-slice.ts planche.webp 3x2 tir-des-arcanes,morsure-de-serpent,visee,fleches-multiples,salve,marque-du-chasseur
```

Les cases sont trouvées et rognées toutes seules, puis lues de gauche à droite et de haut en bas. Chaque icône devient un TGA 128×128, avec un aperçu PNG dans `art/`, et elle est notée dans `perso.json`. Le générateur des icônes provisoires (`bun scripts/hunter-icons.ts`) n'y touche plus.

**Déjà peintes à la main** : Tir des arcanes, Morsure de serpent, Visée, Flèches multiples, Salve, Marque du chasseur (planche 1) ; Piège givrant, Piège de givre, Piège d'immolation, Piège explosif, Feindre la mort, Intimidation (planche 2) ; Coupure d'ailes, Invocation de faucon, Tir rapide, Trait de choc, Guérison du familier, Aura de précision (planche 3) ; Attaque, Suis, Grondement, Morsure, Griffe, Célérité du familier (planche 4) ; Reste, Défensif, Passif, Aide, Agressif, Appel du familier (planche 5) ; les 8 pistages (planche 6, refaits sur `art/planche-autre-11.webp`) ; Sabre-de-l'aube rayé, Camouflage dans l'ombre (planche 7) ; Tir automatique, Tir assuré, Flèche de dispersion, Tir bâillonnant, Tir tranquillisant, Tir provocateur (planche 8) ; Piqûre de scorpide, Morsure de vipère, Piqûre de wyverne, Fusée éclairante, Détournement, Piège à serpents (planche 9) ; Aspects du faucon, du singe, du guépard, de la meute, de la vipère et de la bête (planche 10) ; Attaque du raptor, Morsure de la mangouste, Contre-attaque, Désengagement, Dissuasion, Promptitude (planche 11) ; Renvoyer, Ressusciter et Nourrir le familier, Courroux bestial, Ordre de tuer, Apprivoiser une bête (planche 12) ; Aspect de la nature, Connaissance des bêtes, Œil de la bête, Effrayer une bête (planche 13) ; Guérison du familier refaite sur `art/planche-autre-10.webp`.

**Paladin, peintes une par une** (une image par sort, cadre doré gardé, découpée avec `1x1 --cadre` : seul le fond hors du cadre, dans les coins arrondis, devient transparent) : les 9 sceaux et jugements, les bénédictions, les 7 auras, 15 sorts de soin et de protection, 12 de combat, 4 utilitaires et montures.

Les planches 8 et 9 ont un cadre doré et des verts plus froids : elles sont découpées avec `--marge=0.09 --accord=-11:1.5:1.07` (marge élargie, verts ramenés vers l'olive des autres).

La planche 10 a un fond noir entre les cases et des couleurs très ternes : `--fond-sombre --regulier --marge=0.06 --global=1.8:0.9 --accord=-12:2.5:0.7` (cases centrées sur la détection, saturation remontée, verts recalés). Même style pour la planche 11, aux verts un peu plus francs : `--accord=-18:2.8:0.7`. Planche 12, moins terne et plus sombre : `--global=1.45:1.04 --accord=-12:2.4:0.7`. Planche 13 : `--marge=0.08 --global=1.35:0.9 --accord=-12:2.4:0.88`.

L'id est celui du rang 1 ; tous les rangs du sort prennent la même icône.

## Tirs

| Sort | Id | Fichier |
|---|---|---|
| Tir automatique | 75 | `tir-automatique.tga` |
| Tir des arcanes | 3044 | `tir-des-arcanes.tga` |
| Visée | 19434 | `visee.tga` |
| Tir assuré | 34120 | `tir-assure.tga` |
| Flèches multiples | 2643 | `fleches-multiples.tga` |
| Salve | 1510 | `salve.tga` |
| Trait de choc | 5116 | `trait-de-choc.tga` |
| Flèche de dispersion | 19503 | `fleche-de-dispersion.tga` |
| Tir bâillonnant | 34490 | `tir-baillonnant.tga` |
| Tir tranquillisant | 19801 | `tir-tranquillisant.tga` |
| Tir provocateur | 20736 | `tir-provocateur.tga` |
| Tir rapide | 3045 | `tir-rapide.tga` |
| Aura de précision | 19506 | `aura-de-precision.tga` |
| Marque du chasseur | 1130 | `marque-du-chasseur.tga` |
| Fusée éclairante | 1543 | `fusee-eclairante.tga` |
| Détournement | 34477 | `detournement.tga` |
| Invocation de faucon | 1293527 (rang 4) | `invocation-de-faucon.tga` |

## Piqûres

| Sort | Id | Fichier |
|---|---|---|
| Morsure de serpent | 1978 | `morsure-de-serpent.tga` |
| Piqûre de scorpide | 3043 | `piqure-de-scorpide.tga` |
| Morsure de vipère | 3034 | `morsure-de-vipere.tga` |
| Piqûre de wyverne | 19386 | `piqure-de-wyverne.tga` |

## Aspects

| Sort | Id | Fichier |
|---|---|---|
| Aspect du faucon | 13165 | `aspect-du-faucon.tga` |
| Aspect du singe | 13163 | `aspect-du-singe.tga` |
| Aspect du guépard | 5118 | `aspect-du-guepard.tga` |
| Aspect de la meute | 13159 | `aspect-de-la-meute.tga` |
| Aspect de la vipère | 34074 | `aspect-de-la-vipere.tga` |
| Aspect de la bête | 13161 | `aspect-de-la-bete.tga` |
| Aspect de la nature | 20043 | `aspect-de-la-nature.tga` |

## Pièges

| Sort | Id | Fichier |
|---|---|---|
| Piège givrant | 1499 | `piege-givrant.tga` |
| Piège de givre | 13809 | `piege-de-givre.tga` |
| Piège d'immolation | 13795 | `piege-dimmolation.tga` |
| Piège explosif | 13813 | `piege-explosif.tga` |
| Piège à serpents | 34600 | `piege-a-serpents.tga` |

## Mêlée et survie

| Sort | Id | Fichier |
|---|---|---|
| Attaque du raptor | 2973 | `attaque-du-raptor.tga` |
| Morsure de la mangouste | 1495 | `morsure-de-la-mangouste.tga` |
| Coupure d'ailes | 2974 | `coupure-d-ailes.tga` |
| Contre-attaque | 19306 | `contre-attaque.tga` |
| Désengagement | 781 | `desengagement.tga` |
| Dissuasion | 19263 | `dissuasion.tga` |
| Feindre la mort | 5384 | `feindre-la-mort.tga` |
| Promptitude | 23989 | `promptitude.tga` |

## Familier et bêtes

| Sort | Id | Fichier |
|---|---|---|
| Appel du familier | 883 | `appel-du-familier.tga` |
| Renvoyer le familier | 2641 | `renvoyer-le-familier.tga` |
| Ressusciter le familier | 982 | `ressusciter-le-familier.tga` |
| Guérison du familier | 136 | `guerison-du-familier.tga` |
| Nourrir le familier | 6991 | `nourrir-le-familier.tga` |
| Courroux bestial | 19574 | `courroux-bestial.tga` |
| Intimidation | 19577 | `intimidation.tga` |
| Ordre de tuer | 34026 | `ordre-de-tuer.tga` |
| Apprivoiser une bête | 1515 | `apprivoiser-une-bete.tga` |
| Connaissance des bêtes | 1462 | `connaissance-des-betes.tga` |
| Œil de la bête | 1002 | `oeil-de-la-bete.tga` |
| Effrayer une bête | 1513 | `effrayer-une-bete.tga` |

## Barre du familier

Attaque et Suis sont des ordres, pas des sorts : ils sont repérés par leur jeton (PET_ACTION_ATTACK, PET_ACTION_FOLLOW). Les techniques le sont par leur nom, pour tous les rangs.

| Action | Id | Fichier |
|---|---|---|
| Attaque | ordre | `familier-attaque.tga` |
| Suis | ordre | `familier-suivre.tga` |
| Reste (Pas bouger) | ordre | `familier-reste.tga` |
| Agressif | mode | `familier-agressif.tga` |
| Défensif | mode | `familier-defensif.tga` |
| Passif | mode | `familier-passif.tga` |
| Aide (seulement si le client a ce mode) | mode | `familier-aide.tga` |
| Grondement | 2649 | `grondement.tga` |
| Morsure | 17253 | `morsure.tga` |
| Griffe | 16827 | `griffe.tga` |
| Célérité | 23099 | `celerite.tga` |

## Race et montures

| Sort | Id | Fichier |
|---|---|---|
| Camouflage dans l'ombre | 20580 | `camouflage-dans-l-ombre.tga` |
| Sabre-de-l'aube rayé (monture) | par son nom | `sabre-de-l-aube-raye.tga` |

La monture n'a pas d'id fiable : elle est reconnue par son nom exact, « Sabre-de-l'aube rayé » ou « Invocation de Sabre-de-l'aube rayé », posée depuis le grimoire ou depuis le journal des montures.

## Pistage

| Sort | Id | Fichier |
|---|---|---|
| Pistage des bêtes | 1494 | `pistage-betes.tga` |
| Pistage des humanoïdes | 19883 | `pistage-humanoides.tga` |
| Pistage des morts-vivants | 19884 | `pistage-morts-vivants.tga` |
| Pistage des camouflés | 19885 | `pistage-camoufles.tga` |
| Pistage des élémentaires | 19880 | `pistage-elementaires.tga` |
| Pistage des démons | 19878 | `pistage-demons.tga` |
| Pistage des géants | 19882 | `pistage-geants.tga` |
| Pistage des draconiens | 19879 | `pistage-draconiens.tga` |

Pour ajouter un sort qui manque : ajoute une ligne dans `Data.lua` (`[id] = "nom-du-fichier",`) et dépose `Icons/nom-du-fichier.tga`.

## Suivi des faucons (Invocation de faucon)

Deux médaillons côte à côte, un par faucon (2 au maximum). Libre, le médaillon est plein et brille doucement. Une fois le faucon invoqué, il devient gris avec le temps restant écrit dessous, et se remplit par le bas pendant les 18 s de vie du faucon ; un 3e faucon remplace celui qui expire le plus tôt.

| Image | Fichier |
|---|---|
| Faucon invoqué (gris, sous le remplissage) | `faucon-vide.tga` |
| Faucon libre, et remplissage | `faucon-plein.tga` |

Découpées avec `--detoure` : le dessin garde sa forme ronde, le fond est transparent.

- `/chi faucon` : déverrouille le cadre pour le glisser ailleurs, puis le refixe
- `/chi faucon test` : invoque un faucon fictif pour voir le rendu
- `/chi faucon taille 1.5` : grossit les médaillons (1.25 par défaut)
- `/chi faucon duree 20` : change la durée si un talent la modifie
- `/chi faucon reset` : remet le cadre à sa place ; `/chi faucon cache` : le masque ou le réaffiche

## Paladin : sceaux et jugements

| Sort | Id | Fichier |
|---|---|---|
| Jugement | 20271 | `jugement.tga` |
| Jugement rapide (talent, propre à Forever) | 1310994 | `jugement-rapide.tga` |
| Sceau de piété | 21084 | `sceau-de-piete.tga` |
| Sceau du Croisé | 21082 | `sceau-du-croise.tga` |
| Sceau de justice | 20164 | `sceau-de-justice.tga` |
| Sceau de lumière | 20165 | `sceau-de-lumiere.tga` |
| Sceau de sagesse | 20166 | `sceau-de-sagesse.tga` |
| Sceau d'autorité (talent) | 20375 | `sceau-d-autorite.tga` |
| Sceau de fureur (propre à Forever) | 20423 | `sceau-de-fureur.tga` |

## Paladin : bénédictions

Les supérieures ont trois rayons sous le dessin. Protection et Liberté n'ont pas de version supérieure sur Forever : elles prennent quand même le dessin à rayons.

| Sort | Id | Fichier |
|---|---|---|
| Bénédiction de puissance | 19740 | `benediction-de-puissance.tga` |
| Bénédiction de puissance supérieure | 25782 | `benediction-de-puissance-superieure.tga` |
| Bénédiction des rois | 20217 | `benediction-des-rois.tga` |
| Bénédiction des rois supérieure | 25898 | `benediction-des-rois-superieure.tga` |
| Bénédiction de sagesse | 19742 | `benediction-de-sagesse.tga` |
| Bénédiction de sagesse supérieure | 25894 | `benediction-de-sagesse-superieure.tga` |
| Bénédiction de protection | 1022 | `benediction-de-protection.tga` |
| Bénédiction de liberté | 1044 | `benediction-de-liberte.tga` |

## Paladin : auras

| Sort | Id | Fichier |
|---|---|---|
| Aura de dévotion | 465 | `aura-de-devotion.tga` |
| Aura de vindicte | 7294 | `aura-de-vindicte.tga` |
| Aura de concentration | 19746 | `aura-de-concentration.tga` |
| Aura de sainteté | 20218 | `aura-de-saintete.tga` |
| Aura de résistance à l'Ombre | 19876 | `aura-de-resistance-a-l-ombre.tga` |
| Aura de résistance au Feu | 19891 | `aura-de-resistance-au-feu.tga` |
| Aura de résistance au Givre | 19888 | `aura-de-resistance-au-givre.tga` |

## Paladin : soins et protection

Éclair lumineux et Épuration sont aussi reconnus par leur nom sans accent (« Eclair lumineux », « Epuration »), l'orthographe du client pour certains rangs.

| Sort | Id | Fichier |
|---|---|---|
| Lumière sacrée | 635 | `lumiere-sacree.tga` |
| Éclair lumineux | 19750 | `eclair-lumineux.tga` |
| Horion sacré (talent) | 20473 | `horion-sacre.tga` |
| Vigile de Lumière (talent, propre à Forever) | 1310911 | `vigile-de-lumiere.tga` |
| Serment de lumière (talent, propre à Forever) | 1328548 | `serment-de-lumiere.tga` |
| Faveur divine (talent) | 20216 | `faveur-divine.tga` |
| Imposition des mains | 633 | `imposition-des-mains.tga` |
| Protection divine | 498 | `protection-divine.tga` |
| Bouclier divin | 642 | `bouclier-divin.tga` |
| Rempart de templier (talent, propre à Forever) | 1311015 | `rempart-de-templier.tga` |
| Intervention divine | 19752 | `intervention-divine.tga` |
| Purification | 1152 | `purification.tga` |
| Épuration | 4987 | `epuration.tga` |
| Rédemption | 7328 | `redemption.tga` |
| Voix de la vérité (propre à Forever) | 1310897 | `voix-de-la-verite.tga` |

## Paladin : combat

| Sort | Id | Fichier |
|---|---|---|
| Frappe sacrée (propre à Forever) | 10333 | `frappe-sacree.tga` |
| Sentence sacrée (talent, propre à Forever) | 1311087 | `sentence-sacree.tga` |
| Courroux descellé (talent, propre à Forever) | 1310735 | `courroux-descelle.tga` |
| Bouclier sacré (talent) | 20925 | `bouclier-sacre.tga` |
| Serment du bouclier (talent passif, propre à Forever) | 1328544 | `serment-du-bouclier.tga` |
| Consécration | 26573 | `consecration.tga` |
| Exorcisme | 879 | `exorcisme.tga` |
| Colère divine | 2812 | `colere-divine.tga` |
| Marteau de la justice | 853 | `marteau-de-la-justice.tga` |
| Marteau de courroux | 24275 | `marteau-de-courroux.tga` |
| Repentir (talent) | 20066 | `repentir.tga` |
| Fureur vertueuse | 25780 | `fureur-vertueuse.tga` |

## Paladin : utilitaires et montures

Les montures sont aussi reconnues par leur nom, pour le bouton posé depuis le journal des montures : « Invocation d'un cheval de guerre », « Cheval de guerre », « Invocation de destrier », « Destrier ». Si le journal les nomme autrement, ajouter le nom exact dans `names` (scripts/hunter-icons.ts).

| Sort | Id | Fichier |
|---|---|---|
| Renvoi des morts-vivants | 2878 | `renvoi-des-morts-vivants.tga` |
| Détection des morts-vivants | 5502 | `detection-des-morts-vivants.tga` |
| Invocation d'un cheval de guerre | 13819 | `cheval-de-guerre.tga` |
| Invocation de destrier | 23214 | `destrier.tga` |

## Ornements de la barre

Quatre angles autour du bloc des barres du bas, à la place des griffons : `hg`, `hd`, `bg`, `bd` (haut gauche, haut droite, bas gauche, bas droite). Chaque dessin se retourne tout seul pour épouser son coin. Les réglages sont gardés par classe : le chasseur a la plume (bas gauche) et le lion (haut droite), le paladin a les ailes en haut et les lys en bas.

| Dessin | Fichier | Coin peint |
|---|---|---|
| `aile` | `ornement-aile.tga` | haut gauche |
| `aile-ornee` | `ornement-aile-ornee.tga` | haut gauche |
| `lys` | `ornement-lys.tga` | bas gauche |
| `plume` | `ornement-gauche.tga` | bas gauche |
| `lion` | `ornement-droite.tga` | haut droite |

Commandes : `/chi ornements hg cache` (ou `montre`), `/chi ornements hg aile-ornee` (change le dessin), `/chi ornements hg miroir v` (retourne en plus du sens automatique : `h`, `v`, `hv`, `aucun`), `/chi ornements liste`, `/chi ornements taille 1.2`, `/chi ornements` (déverrouiller pour glisser), `/chi ornements reset`.

Nouvel ornement : `bun scripts/plume-ornement.ts <image transparente> ornement-<nom>`, qui affiche le croisement des tiges (`fx`, `fy`) à reporter dans `DESSINS` (Ornements.lua).

## Alertes du paladin tank (Gardien.lua)

Un cadre déplaçable, visible seulement sur un paladin. Chaque bloc n'apparaît que s'il a quelque chose à dire :

- **Fureur vertueuse absente** : bandeau rouge quand le sort est connu mais pas actif, en combat ou en groupe (`/chi gardien fureur toujours` ou `jamais` pour changer).
- **Longanimité** : sablier et temps restant de l'affaiblissement (Rempart de templier et Bouclier divin bloqués).
- **Bouclier sacré** : 4 boucliers allumés selon les charges restantes, et le temps restant. Reste visible, éteint, quand le sort est connu.
- **Redoute** : 5 gemmes pour les blocages restants, le compte et la barre du temps.

Auras lues par le nom tiré de l'id (25780, 25771, 20925, 20128), avec le nom français en secours. Si le client ne donne pas le nombre de charges, toutes les charges sont montrées allumées. À vérifier en jeu.

Commandes : `/chi gardien` (déverrouiller pour glisser, tous les blocs montrés), `/chi gardien test` (15 s de démonstration), `/chi gardien cache`, `/chi gardien reset`.

Textures (`gardien-*.tga`) converties par `bun scripts/plume-ornement.ts <image> <fichier> --rogne --taille=128` (barre : `--taille=512x32`).

Les planches `planche-autre-8` à `planche-autre-12` viennent de l'autre poste (numérotées autrement que les planches 8 à 13 d'ici). Un cadre allongé avait été préparé là-bas (`scripts/hunter-icons-cadre.ts`) mais il était désactivé : la réécriture des ornements en quatre angles ne le reprend pas.
