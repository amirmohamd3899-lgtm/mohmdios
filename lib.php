<?php
session_start();
function h($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');}
function meta(){ $p=__DIR__.'/latest.json'; if(!is_file($p))return ['version'=>'منتشر نشده','file'=>'']; $v=json_decode(file_get_contents($p),true); return is_array($v)?$v:['version'=>'منتشر نشده','file'=>''];}
function save_meta($v){file_put_contents(__DIR__.'/latest.json',json_encode($v,JSON_UNESCAPED_UNICODE|JSON_PRETTY_PRINT),LOCK_EX);}
function token(){if(empty($_SESSION['csrf']))$_SESSION['csrf']=bin2hex(random_bytes(24));return $_SESSION['csrf'];}
function verify_token(){if(!hash_equals($_SESSION['csrf']??'',$_POST['csrf']??'')){http_response_code(403);exit('درخواست نامعتبر');}}
function admin_only(){if(empty($_SESSION['admin'])){header('Location: admin.php');exit;}}
