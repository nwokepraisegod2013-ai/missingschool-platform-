<?php
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\PostController;
use App\Http\Controllers\CommentController;
Route::post('/register',[AuthController::class,'register']);
Route::post('/login',[AuthController::class,'login']);
Route::get('/posts',[PostController::class,'index']);
Route::middleware('auth:sanctum')->group(function(){
    Route::get('/me',[AuthController::class,'me']);
    Route::post('/logout',[AuthController::class,'logout']);
    Route::post('/posts',[PostController::class,'store']);
    Route::delete('/posts/{post}',[PostController::class,'destroy']);
    Route::post('/posts/{post}/like',[PostController::class,'toggleLike']);
    Route::post('/posts/{post}/comments',[CommentController::class,'store']);
});
