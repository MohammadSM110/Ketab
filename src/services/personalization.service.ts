/**
 * KetabGap - Transparent Rule-Based Personalization Engine
 * Personalizes Home Feed, Explore, Recommended Rooms, and Topics based on
 * user reading interests, followed topics, and active gathering history.
 */

import { Room } from '../types/room';
import { Topic } from '../types/topic';
import { User } from '../types/user';

export interface PersonalizedRoomItem {
  room: Room;
  isRecommended: boolean;
  recommendationReason?: string;
  relevanceScore: number;
}

export interface PersonalizedTopicItem {
  topic: Topic;
  isRecommended: boolean;
  recommendationReason?: string;
  isFollowed: boolean;
}

export class PersonalizationService {
  /**
   * Rank and personalize rooms for Home Feed
   */
  public static personalizeRooms(
    rooms: Room[],
    userInterests: string[] = [],
    followedTopicIds: string[] = [],
    joinedRoomIds: string[] = []
  ): PersonalizedRoomItem[] {
    const interestSet = new Set(userInterests.map((i) => i.toLowerCase()));
    const followedSet = new Set(followedTopicIds.map((f) => f.toLowerCase()));
    const joinedSet = new Set(joinedRoomIds);

    return rooms
      .map((room) => {
        let score = 0;
        let reason = '';

        // Priority 1: Live rooms receive inherent immediacy boost
        if (room.status === 'live') {
          score += 50;
        }

        // Priority 2: Direct match with followed topics
        const roomTopics = room.topicIds || [];
        const hasFollowedTopic = roomTopics.some((t) => followedSet.has(t.toLowerCase()));
        if (hasFollowedTopic) {
          score += 40;
          reason = 'بر اساس موضوعات دنبال‌شده شما';
        }

        // Priority 3: Match with declared reading interests
        const hasInterestMatch = roomTopics.some((t) => interestSet.has(t.toLowerCase())) ||
          (room.bookSnapshot && interestSet.has(room.bookSnapshot.title.toLowerCase()));
        if (hasInterestMatch) {
          score += 30;
          if (!reason) {
            reason = 'مطابق با علاقه‌مندی‌های مطالعاتی شما';
          }
        }

        // Priority 4: Previously joined host or book
        if (joinedSet.has(room.id)) {
          score += 15;
          if (!reason) {
            reason = 'از اتاق‌های شرکت‌کرده قبلی شما';
          }
        }

        // Priority 5: High attendance / popularity
        score += Math.min((room.memberCount || 0) * 2, 20);

        const isRecommended = score >= 40;

        return {
          room,
          isRecommended,
          recommendationReason: isRecommended ? reason : undefined,
          relevanceScore: score,
        };
      })
      .sort((a, b) => b.relevanceScore - a.relevanceScore);
  }

  /**
   * Recommend Topics based on reading interests and affinity
   */
  public static personalizeTopics(
    allTopics: Topic[],
    userInterests: string[] = [],
    followedTopicIds: string[] = []
  ): PersonalizedTopicItem[] {
    const interestSet = new Set(userInterests.map((i) => i.toLowerCase()));
    const followedSet = new Set(followedTopicIds.map((f) => f.toLowerCase()));

    return allTopics
      .map((topic) => {
        const isFollowed = followedSet.has(topic.id.toLowerCase());
        const matchesInterest =
          interestSet.has(topic.id.toLowerCase()) ||
          interestSet.has(topic.name.toLowerCase()) ||
          interestSet.has(topic.slug.toLowerCase());

        let reason = '';
        if (matchesInterest) {
          reason = 'بر اساس علایق انتخابی در ثبت‌نام';
        } else if (isFollowed) {
          reason = 'موضوع دنبال‌شده توسط شما';
        }

        return {
          topic,
          isRecommended: matchesInterest,
          recommendationReason: reason || undefined,
          isFollowed,
        };
      })
      .sort((a, b) => {
        // Followed first, then recommended, then follower count
        if (a.isFollowed && !b.isFollowed) return -1;
        if (!a.isFollowed && b.isFollowed) return 1;
        if (a.isRecommended && !b.isRecommended) return -1;
        if (!a.isRecommended && b.isRecommended) return 1;
        return (b.topic.followerCount || 0) - (a.topic.followerCount || 0);
      });
  }
}
