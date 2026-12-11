import { EntityId } from './common';

/**
 * Topic / Category
 * Path: /topics/{topicId}
 */
export interface Topic {
  id: EntityId;
  name: string;
  slug: string;
  description?: string;
  coverImage?: string | null;
  category?: string;
  followerCount: number;
  roomCount: number;
  createdAt: string;
}

/**
 * User Topic Subscription
 * Path: /user_topics/{userId}_{topicId}
 */
export interface UserTopic {
  id: string; // `${userId}_${topicId}`
  userId: EntityId;
  topicId: EntityId;
  createdAt: string;
}
