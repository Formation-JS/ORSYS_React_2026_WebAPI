import express from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { JSONFilePreset } from 'lowdb/node';

const PORT = process.env.PORT ?? 3000;

// Persistance : fichier JSON (créé automatiquement s'il n'existe pas)
const db = await JSONFilePreset('data/db.json', { posts: [] });

const app = express();
// "X-Total-Count" lisible par le client (fetch) depuis le navigateur
app.use(cors({ exposedHeaders: ['X-Total-Count'] }));
app.use(express.json());

// Chaîne obligatoire et non vide (même message si absente, mauvais type ou vide)
const requiredString = (message) => z.string({ error: message }).trim().min(1, message);

// Schéma Zod des données envoyées par le client (POST et PUT)
const postSchema = z.object({
    title: requiredString('Le titre est requis.'),
    content: requiredString('Le contenu est requis.'),
    tags: z.array(requiredString('Chaque tag doit être une chaîne non vide.'), {
        error: 'Les tags doivent être un tableau de chaînes.'
    }).optional().default([]),
    author: requiredString("L'auteur est requis.")
});

// Valide le corps de la requête : renvoie les données nettoyées ou une réponse 400
function validatePost(req, res) {
    const result = postSchema.safeParse(req.body);
    if (!result.success) {
        res.status(400).json({ errors: z.flattenError(result.error).fieldErrors });
        return null;
    }
    return result.data;
}

// Schéma Zod des paramètres de pagination (query string)
const paginationSchema = z.object({
    offset: z.coerce.number().int().min(0).catch(0),
    limit: z.coerce.number().int().min(1).catch(10)
});

// GET /api/posts?offset=0&limit=10 - Liste paginée des posts
app.get('/api/posts', (req, res) => {
    const { offset, limit } = paginationSchema.parse(req.query);
    const { posts } = db.data;

    res.set('X-Total-Count', posts.length);
    res.json(posts.slice(offset, offset + limit));
});

// Renvoie la date ISO la plus récente pour un champ donné (null si aucune date)
// Les posts dont le champ vaut null (ex. jamais modifiés) sont ignorés.
const latestDate = (posts, field) =>
    posts.reduce((max, p) => (p[field] && (max === null || p[field] > max) ? p[field] : max), null);

// GET /api/stats/posts - Statistiques des posts
app.get('/api/stats/posts', (req, res) => {
    const { posts } = db.data;
    res.json({
        count: posts.length,
        lastCreatedAt: latestDate(posts, 'createdAt'),
        lastUpdatedAt: latestDate(posts, 'updatedAt')
    });
});

// GET /api/stats/authors - Statistiques des auteurs
app.get('/api/stats/authors', (req, res) => {
    const { posts } = db.data;

    // Nombre de posts par auteur : Map { auteur (en minuscules) => nombre }
    const postsByAuthor = new Map();
    for (const author of posts.map(p => p.author.toLocaleLowerCase('fr'))) {
        postsByAuthor.set(author, (postsByAuthor.get(author) ?? 0) + 1);
    }

    // Auteur ayant le plus de posts (le premier rencontré en cas d'égalité)
    let mostProlific = null;
    for (const [name, postCount] of postsByAuthor) {
        if (mostProlific === null || postCount > mostProlific.postCount) {
            mostProlific = { name, postCount };
        }
    }

    const count = postsByAuthor.size;
    res.json({
        count,
        averagePosts: count === 0 ? 0 : Math.round((posts.length / count) * 100) / 100,
        mostProlific
    });
});

// GET /api/posts/:id - Détail d'un post
app.get('/api/posts/:id', (req, res) => {
    const post = db.data.posts.find(p => p.id === req.params.id);
    if (!post) {
        return res.status(404).json({ error: 'Post introuvable.' });
    }
    res.json(post);
});

// POST /api/posts - Création d'un post
app.post('/api/posts', async (req, res) => {
    const data = validatePost(req, res);
    if (!data) return;

    const post = {
        id: uuidv4(),
        ...data,
        createdAt: new Date().toISOString(),
        updatedAt: null
    };

    await db.update(({ posts }) => posts.push(post));
    res.status(201).location(`/api/posts/${post.id}`).json(post);
});

// PUT /api/posts/:id - Modification d'un post
app.put('/api/posts/:id', async (req, res) => {
    const data = validatePost(req, res);
    if (!data) return;

    const post = db.data.posts.find(p => p.id === req.params.id);
    if (!post) {
        return res.status(404).json({ error: 'Post introuvable.' });
    }

    Object.assign(post, data, { updatedAt: new Date().toISOString() });

    await db.write();
    res.json(post);
});

// DELETE /api/posts/:id - Suppression d'un post
app.delete('/api/posts/:id', async (req, res) => {
    const index = db.data.posts.findIndex(p => p.id === req.params.id);
    if (index === -1) {
        return res.status(404).json({ error: 'Post introuvable.' });
    }

    await db.update(({ posts }) => posts.splice(index, 1));
    res.status(204).end();
});

app.listen(PORT, () => {
    console.log(`Web API démarrée sur http://localhost:${PORT}`);
});
