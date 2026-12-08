import express from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { JSONFilePreset } from 'lowdb/node';

const PORT = process.env.PORT ?? 3000;

// Persistance : fichier JSON (créé automatiquement s'il n'existe pas)
const db = await JSONFilePreset('data/db.json', { posts: [] });

const app = express();
app.use(cors());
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

// Valide le corps de la requête : renvoie les données nettoyées,
// ou envoie une réponse 400 et renvoie null
function validatePost(req, res) {
    const result = postSchema.safeParse(req.body);
    if (!result.success) {
        res.status(400).json({ errors: z.flattenError(result.error).fieldErrors });
        return null;
    }
    return result.data;
}

// GET /api/posts - Liste des posts
app.get('/api/posts', (req, res) => {
    res.json(db.data.posts);
});

// GET /api/posts/stats - Nombre de posts et dernier post
// (déclarée avant /:id pour ne pas être interceptée)
app.get('/api/posts/stats', (req, res) => {
    const { posts } = db.data;
    res.json({
        count: posts.length,
        last: posts.at(-1) ?? null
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

    const now = new Date().toISOString();
    const post = {
        id: uuidv4(),
        ...data,
        createdAt: now,
        updatedAt: now
    };

    await db.update(({ posts }) => posts.push(post));
    res.status(201).location(`/api/posts/${post.id}`).json(post);
});

// PUT /api/posts/:id - Modification d'un post
app.put('/api/posts/:id', async (req, res) => {
    const post = db.data.posts.find(p => p.id === req.params.id);
    if (!post) {
        return res.status(404).json({ error: 'Post introuvable.' });
    }

    const data = validatePost(req, res);
    if (!data) return;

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

// GET /api/stats/post - Statistique des post
app.get('/api/stats/post', (req, res) => {
    const post = db.data.posts;
   
    res.json({
        count: post.length
    });
});

app.listen(PORT, () => {
    console.log(`Web API démarrée sur http://localhost:${PORT}`);
});
