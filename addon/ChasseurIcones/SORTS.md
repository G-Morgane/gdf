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

**Déjà peintes à la main** : Tir des arcanes, Morsure de serpent, Visée, Flèches multiples, Salve, Marque du chasseur (planche 1) ; Piège givrant, Piège de givre, Piège d'immolation, Piège explosif, Feindre la mort, Intimidation (planche 2) ; Coupure d'ailes, Invocation de faucon, Tir rapide, Trait de choc, Guérison du familier, Aura de précision (planche 3) ; Attaque, Suis, Grondement, Morsure, Griffe, Célérité du familier (planche 4) ; Reste, Défensif, Passif, Aide, Agressif, Appel du familier (planche 5) ; les 8 pistages (planche 6, refaits planche 11) ; Sabre-de-l'aube rayé, Camouflage dans l'ombre (planche 7) ; Aspects du faucon, du singe, du guépard, de la meute, de la vipère et de la bête (planche 8) ; Renvoyer, Ressusciter et Nourrir le familier, Courroux bestial, Ordre de tuer, Apprivoiser une bête (planche 9) ; Aspect de la nature, Connaissance des bêtes, Œil de la bête, Effrayer une bête, Guérison du familier refaite (planche 10) ; Attaque du raptor, Morsure de la mangouste, Contre-attaque, Désengagement, Dissuasion, Promptitude (planche 12).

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

## Décor des barres d'action

Trois éléments remplacent les griffons : `ornement-gauche` (la plume), `ornement-droite` (le lion) et `ornement-cadre`
(le cadre à trois cases, 1024x256, préparé avec `bun scripts/hunter-icons-cadre.ts <image> ornement-cadre`).
`/chi ornements` les déverrouille pour les glisser ; `/chi ornements taille 1.3` grossit les deux coins,
`/chi ornements cadre 0.6` règle la largeur du cadre (ou `cadre 880x260` en pixels, ou la poignée du coin bas droit quand c'est déverrouillé), `/chi ornements cadre off` le masque, `/chi ornements reset` remet tout en place.
