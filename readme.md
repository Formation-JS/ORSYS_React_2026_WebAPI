# Exercice React

## Objectif
Réaliser une application React qui consomme l'api

### Fonctionnalités
- Ajouter un post
- Supprimer un post
- Obtenir la liste des posts
- Afficher les statistiques
  - Pour les posts
  - Pour les auteurs

### Remarques
- Routing optionnel.
- IA autorisée 😉

## Mise en place
Installation des dépendances
```
npm i
```

Démarrage du serveur Web API
```
npm run dev
```
Par défaut, le serveur écoute le port 3000, celui-ci est customisable avec un fichier d'environnement `.env`.

## Liste des endpoints

### /api/posts
- GET : Liste des posts avec pagination
- POST : Ajout d'un post

### /api/posts/:id
- GET : Détails d'un post
- PUT : Modification d'un post
- DELETE : Suppression d'un post

### /api/stats/posts
- GET : Statistiques de l'ensemble des posts

### /api/stats/authors
- GET : Statistiques de l'ensemble des auteurs
