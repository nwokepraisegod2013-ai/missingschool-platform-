<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
class User extends Authenticatable {
    use HasApiTokens, HasFactory, Notifiable;
    protected $fillable = ['name','email','password','role'];
    protected $hidden = ['password','remember_token'];
    protected function casts(): array { return ['email_verified_at'=>'datetime','password'=>'hashed']; }
    public function posts(){ return $this->hasMany(Post::class); }
    public function likes(){ return $this->hasMany(Like::class); }
    public function comments(){ return $this->hasMany(Comment::class); }
    public function isAdmin(): bool { return $this->role === 'admin'; }
}
