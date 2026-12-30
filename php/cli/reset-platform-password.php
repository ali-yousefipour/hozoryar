<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit;}
require_once dirname(__DIR__).'/lib/Db.php';
$username=getenv('HOZORYAR_PLATFORM_USERNAME')?:'';
$password=getenv('HOZORYAR_PLATFORM_PASSWORD')?:'';
if(!preg_match('/^[a-zA-Z0-9_.-]{3,60}$/',$username)||strlen($password)<12){
    fwrite(STDERR,"Set HOZORYAR_PLATFORM_USERNAME and PLATFORM_PASSWORD (12+ characters).\n");exit(2);
}
$pdo=Db::pdo();$pdo->beginTransaction();
try{$row=Db::one('SELECT id FROM platform_admins WHERE username=? FOR UPDATE',[$username]);
    if(!$row)throw new RuntimeException('No such administrator');
    Db::run('UPDATE platform_admins SET password_hash=?,active=1 WHERE id=?',[password_hash($password,PASSWORD_DEFAULT),$row['id']]);
    Db::run('DELETE FROM platform_sessions WHERE admin_id=?',[$row['id']]);
    $pdo->commit();echo "Platform password reset and administrator activated.\n";
}catch(Throwable $e){$pdo->rollBack();fwrite(STDERR,"Platform password reset failed.\n");exit(1);}
