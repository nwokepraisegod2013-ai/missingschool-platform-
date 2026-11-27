<?php

namespace App\Http\Controllers;

use App\Models\Post;
use Cloudinary\Cloudinary;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Throwable;

class PostController extends Controller
{
    public function index(Request $request)
    {
        $posts = Post::with(['user:id,name,role', 'comments.user:id,name'])
            ->withCount(['likes', 'comments'])
            ->latest()
            ->paginate(30);

        $likedIds = $request->user()?->likes()->pluck('post_id')->all() ?? [];

        return response()->json([
            'data' => $posts->getCollection()->map(function (Post $post) use ($likedIds) {
                $item = $post->toArray();
                $item['liked_by_me'] = in_array($post->id, $likedIds);

                $item['media_url'] = $post->media_url
                    ?: ($post->media_path
                        ? url(Storage::disk('public')->url($post->media_path))
                        : null);

                return $item;
            }),
            'next_page_url' => $posts->nextPageUrl(),
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'type' => ['required', 'in:text,photo,video,announcement'],
            'body' => ['nullable', 'string', 'max:5000'],
            'media' => ['nullable', 'file', 'mimes:jpg,jpeg,png,gif,webp,mp4,mov,webm', 'max:51200'],
        ]);

        if (in_array($data['type'], ['photo', 'video'], true) && ! $request->hasFile('media')) {
            return response()->json(['message' => 'Please select a photo or video.'], 422);
        }

        if ($request->hasFile('media')) {
            $mime = $request->file('media')->getMimeType();

            if (
                ($data['type'] === 'photo' && ! str_starts_with($mime, 'image/')) ||
                ($data['type'] === 'video' && ! str_starts_with($mime, 'video/'))
            ) {
                return response()->json([
                    'message' => 'The selected file does not match the post type.',
                ], 422);
            }
        }

        $mediaUrl = null;
        $mediaPublicId = null;

        if ($request->hasFile('media')) {
            try {
                $cloudinary = new Cloudinary(config('cloudinary'));

                $upload = $cloudinary->uploadApi()->upload(
                    $request->file('media')->getRealPath(),
                    [
                        'asset_folder' => 'missingschool/posts',
                        'resource_type' => 'auto',
                    ]
                );

                $mediaUrl = $upload['secure_url'] ?? null;
                $mediaPublicId = $upload['public_id'] ?? null;

                if (! $mediaUrl || ! $mediaPublicId) {
                    throw new \RuntimeException('Cloudinary did not return the required media details.');
                }
            } catch (Throwable $e) {
                Log::error('Cloudinary media upload failed.', [
                    'message' => $e->getMessage(),
                ]);

                return response()->json([
                    'message' => 'Media upload failed. Please try again.',
                ], 502);
            }
        }

        try {
            $post = Post::create([
                'user_id' => $request->user()->id,
                'type' => $data['type'],
                'body' => $data['body'] ?? '',
                'media_path' => null,
                'media_url' => $mediaUrl,
                'media_public_id' => $mediaPublicId,
            ]);
        } catch (Throwable $e) {
            if ($mediaPublicId) {
                try {
                    $cloudinary = new Cloudinary(config('cloudinary'));

                    $cloudinary->uploadApi()->destroy($mediaPublicId, [
                        'resource_type' => $data['type'] === 'video' ? 'video' : 'image',
                    ]);
                } catch (Throwable $cleanupError) {
                    Log::error('Cloudinary cleanup failed after post creation error.', [
                        'message' => $cleanupError->getMessage(),
                    ]);
                }
            }

            throw $e;
        }

        return response()->json($post->load('user:id,name,role'), 201);
    }

    public function destroy(Request $request, Post $post)
    {
        abort_unless(
            $request->user()->isAdmin() || $request->user()->id === $post->user_id,
            403,
            'You cannot delete this post.'
        );

        if ($post->media_public_id) {
            try {
                $cloudinary = new Cloudinary(config('cloudinary'));

                $cloudinary->uploadApi()->destroy($post->media_public_id, [
                    'resource_type' => $post->type === 'video' ? 'video' : 'image',
                    'invalidate' => true,
                ]);
            } catch (Throwable $e) {
                Log::error('Cloudinary media deletion failed.', [
                    'post_id' => $post->id,
                    'message' => $e->getMessage(),
                ]);

                return response()->json([
                    'message' => 'Could not delete the uploaded media. Please try again.',
                ], 502);
            }
        }

        if ($post->media_path) {
            Storage::disk('public')->delete($post->media_path);
        }

        $post->delete();

        return response()->json(['message' => 'Post deleted']);
    }

    public function toggleLike(Request $request, Post $post)
    {
        $like = $post->likes()->where('user_id', $request->user()->id)->first();

        if ($like) {
            $like->delete();
            $liked = false;
        } else {
            $post->likes()->firstOrCreate(['user_id' => $request->user()->id]);
            $liked = true;
        }

        return response()->json([
            'liked' => $liked,
            'likes_count' => $post->likes()->count(),
        ]);
    }
}
