// The only way into Intake: how a post gets in, step by step.
export { createPipeline, textHash, type Outcome, type Post } from './pipeline.ts';
export { postRoutes } from './posts.ts';
export { importPosts, type Collected, type Extraction } from './import.ts';
