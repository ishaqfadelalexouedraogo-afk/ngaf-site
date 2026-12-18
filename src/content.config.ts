// Les contenus du site, rangés comme une petite base de données typée.
// Chaque fichier de src/content est vérifié à la construction du site :
// une faute de frappe dans un champ obligatoire bloque la publication au lieu
// d'afficher une page cassée.
import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
import { z } from "astro/zod";

const texte = z.string().trim().min(1);

const poles = defineCollection({
  loader: file("src/content/poles.json"),
  schema: z.object({
    ordre: z.number().int().positive(),
    initiales: z.string().length(2),
    nom: texte,
    mission: texte,
    // Renseigner le nom du responsable et la photo (dans src/assets/equipe/) quand ils sont connus
    responsable: z.string().trim().min(1).nullable(),
    photo: z.string().trim().min(1).nullable(),
    accueil: z.boolean(),
  }),
});

// La direction : nom, titre et rôle de chacun ; la photo (dans src/assets/equipe/) viendra plus tard
const direction = defineCollection({
  loader: file("src/content/direction.json"),
  schema: z.object({
    ordre: z.number().int().positive(),
    nom: texte,
    titre: texte,
    role: texte,
    photo: z.string().trim().min(1).nullable(),
  }),
});

const formations = defineCollection({
  loader: file("src/content/formations.json"),
  schema: z.object({
    ordre: z.number().int().positive(),
    categorie: z.enum(["bourse", "ia"]),
    niveau: z.string().nullable(),
    titre: texte,
    public: texte,
    objectifs: z.array(texte).min(1),
    programme: z.array(texte).min(1),
  }),
});

const evenements = defineCollection({
  loader: file("src/content/evenements.json"),
  schema: z.object({
    date: z.coerce.date(),
    // false : seul le mois est connu (« Février 2027 »)
    datePrecise: z.boolean(),
    type: z.enum(["formation", "atelier", "panel"]),
    titre: texte,
    description: texte,
    lien: z.string().nullable(),
    libelleLien: z.string().nullable(),
  }),
});

const faq = defineCollection({
  loader: file("src/content/faq.json"),
  schema: z.object({
    ordre: z.number().int().positive(),
    categorie: texte,
    question: texte,
    // Peut contenir des liens HTML simples vers les pages du site
    reponse: texte,
  }),
});

const glossaire = defineCollection({
  loader: file("src/content/glossaire.json"),
  schema: z.object({ ordre: z.number().int().positive(), terme: texte, definition: texte }),
});

const services = defineCollection({
  loader: file("src/content/services.json"),
  schema: z.object({
    ordre: z.number().int().positive(),
    icone: z.enum(["formation", "ia", "graphique", "groupe", "dialogue", "reseau"]),
    titre: texte,
    description: texte,
    lien: texte,
    bientot: z.boolean(),
  }),
});

const guides = defineCollection({
  loader: glob({ pattern: "*.md", base: "src/content/guides" }),
  schema: z.object({
    titre: texte,
    ordre: z.number().int().positive(),
    resume: texte,
    illustration: z.enum(["brvm", "sgi", "arnaque"]),
    legende: texte,
    // chiffres repères affichés en tête du guide (facultatif)
    reperes: z.array(z.object({ valeur: texte, libelle: texte })).optional(),
    // photo réelle (facultative) : fichier déposé dans src/assets/guides/, avec son crédit.
    // N'utiliser qu'une photo dont vous avez les droits (votre photo, ou autorisation écrite).
    photo: z.object({ fichier: texte, alt: texte, credit: texte }).optional(),
  }),
});

// Analyses économiques et financières : un article par fichier Markdown.
// Chaque chiffre cité doit venir d'une source publique indiquée dans « sources ».
const analyses = defineCollection({
  loader: glob({ pattern: "*.md", base: "src/content/analyses" }),
  schema: z.object({
    titre: texte,
    date: z.coerce.date(),
    theme: z.enum(["Marchés", "Économie", "Entreprises"]),
    resume: texte,
    auteur: texte.default("Pôle Analyse financière"),
    sources: z.array(z.object({ libelle: texte, url: z.url() })).default([]),
  }),
});

export const collections = { poles, direction, formations, evenements, faq, glossaire, services, guides, analyses };
