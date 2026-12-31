import { getSecret } from 'astro:env/server';
import { createClient, isMicroCMSRequestError } from 'microcms-js-sdk';
import preview from '../data/preview.json';

type About = {
  bio?: string | null;
  bio_ja?: string | null;
};

type Work = {
  icon?: string | null;
  title?: string | null;
  headline?: string | null;
  description?: string | null;
  url?: string | null;
};

type Blog = {
  id: string;
  publishedAt: string;
  title: string;
  description: string;
  content: (
    | { fieldId: 'blog_body'; body?: string | null }
    | { fieldId: 'external_blog'; url?: string | null }
  )[];
};

function createCMSClient() {
  const serviceDomain = getSecret('MICROCMS_SERVICE_DOMAIN')?.trim();
  const apiKey = getSecret('MICROCMS_API_KEY')?.trim();

  if (!serviceDomain && !apiKey) {
    console.warn('[microCMS] No credentials configured. Using local preview data.');
    return null;
  }
  if (!serviceDomain || !apiKey || !/^[a-z0-9-]+$/i.test(serviceDomain)) {
    throw new Error('Set MICROCMS_SERVICE_DOMAIN to the subdomain only and provide MICROCMS_API_KEY.');
  }

  return createClient({ serviceDomain, apiKey });
}

const client = createCMSClient();

export async function getAbout(): Promise<About> {
  if (!client) return preview.about;

  try {
    return await client.getObject<About>({ endpoint: 'about' });
  } catch (error) {
    // The object API returns 404 when no content is published.
    if (isMicroCMSRequestError(error) && error.status === 404) return {};
    throw error;
  }
}

export async function getWorks(): Promise<Work[]> {
  if (!client) return preview.works;
  return client.getAllContents<Work>({ endpoint: 'works' });
}

export async function getBlogs(): Promise<Blog[]> {
  if (!client) return preview.blogs as Blog[];
  return client.getAllContents<Blog>({ endpoint: 'blogs', queries: { orders: '-publishedAt' } });
}
