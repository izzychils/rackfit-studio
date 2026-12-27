import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui';
import type { CommunityDesign } from '@/domain/design/contract';
import { useAccount } from '@/features/auth/store';
import { signInPath } from '@/features/auth/way-back';
import { messageOf } from '@/lib/api';
import { lookbookApi } from './api';

/** Counts at once, and takes it back if the shop did not hear it. */
export function LikeButton({ design }: { design: CommunityDesign }) {
  const router = useRouter();
  const account = useAccount();
  const [{ liked, likes }, setState] = useState({ liked: design.liked, likes: design.likes });
  const [problem, setProblem] = useState('');
  const press = async () => {
    if (!account) return router.push(signInPath());
    const before = { liked, likes };
    setProblem('');
    setState({ liked: !liked, likes: likes + (liked ? -1 : 1) });
    try {
      const reply = await lookbookApi.like(design.id, !liked);
      if (reply?.likes !== undefined) setState({ liked: reply.liked ?? !liked, likes: reply.likes });
    } catch (error) {
      setState(before);
      setProblem(messageOf(error));
    }
  };
  return (
    <>
      <Button
        tone="secondary"
        icon="heart"
        aria-pressed={liked}
        aria-label={`Like ${design.title}, ${likes} ${likes === 1 ? 'like' : 'likes'}`}
        disabled={account === undefined}
        onClick={() => void press()}
      >
        {liked ? 'Liked' : 'Like'} {likes > 0 && likes}
      </Button>
      {problem && <p role="alert">{problem}</p>}
    </>
  );
}
