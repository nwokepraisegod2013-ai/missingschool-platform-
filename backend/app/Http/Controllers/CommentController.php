<?php
namespace App\Http\Controllers;
use App\Models\Post;
use Illuminate\Http\Request;
class CommentController extends Controller {
    public function store(Request $r, Post $post){
        $data=$r->validate(['body'=>'required|string|max:1000']);
        $comment=$post->comments()->create(['user_id'=>$r->user()->id,'body'=>$data['body']]);
        return response()->json($comment->load('user:id,name'),201);
    }
}
