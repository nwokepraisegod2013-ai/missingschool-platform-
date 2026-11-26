<?php
namespace Database\Seeders;
use Illuminate\Database\Seeder;
use App\Models\User;
class DatabaseSeeder extends Seeder {
 public function run():void {
  User::firstOrCreate(['email'=>'admin@missingschool.test'],['name'=>'MissingSchool Admin','password'=>'password','role'=>'admin']);
 }
}
