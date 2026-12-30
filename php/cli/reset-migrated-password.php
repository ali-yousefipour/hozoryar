<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit;}
require_once dirname(__DIR__).'/lib/Db.php';

$company=getenv('HOZORYAR_RESET_COMPANY')?:'';
$username=getenv('HOZORYAR_RESET_USERNAME')?:'';
$password=getenv('HOZORYAR_RESET_PASSWORD')?:'';
if(!preg_match('/^[a-z0-9][a-z0-9-]{1,59}$/',$company)||!preg_match('/^[a-zA-Z0-9_.-]{3,60}$/',$username)||strlen($password)<12){
    fwrite(STDERR,"Set HOZORYAR_RESET_COMPANY, RESET_USERNAME and RESET_PASSWORD (12+ characters).\n");exit(2);
}
$cid=Db::one('SELECT id FROM companies WHERE slug=?',[$company]);
if(!$cid){fwrite(STDERR,"Company does not exist.\n");exit(1);}
$pdo=Db::pdo();$pdo->beginTransaction();
try{
    $user=Db::one('SELECT id FROM users WHERE company_id=? AND username=? FOR UPDATE',[$cid['id'],$username]);
    if(!$user)throw new RuntimeException('User not found in company');
    Db::run('UPDATE users SET password_hash=? WHERE company_id=? AND id=?',
        [password_hash($password,PASSWORD_DEFAULT),$cid['id'],$user['id']]);
    Db::run('DELETE FROM sessions WHERE company_id=? AND user_id=?',[$cid['id'],$user['id']]);
    $pdo->commit();echo "Password reset and sessions revoked.\n";
}catch(Throwable $e){$pdo->rollBack();fwrite(STDERR,"Password reset failed.\n");exit(1);}
