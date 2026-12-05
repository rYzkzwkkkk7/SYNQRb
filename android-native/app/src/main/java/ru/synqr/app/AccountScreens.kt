package ru.synqr.app

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.*
import androidx.navigation.NavHostController
import kotlinx.coroutines.launch

@Composable internal fun ProfileScreen(user:SynqrUser?,nav:NavHostController,onLogout:()->Unit)=Page{
    BrandHeader(nav);Text("Профиль",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    if(user==null){Text("Войдите или создайте аккаунт SYNQR.",color=Muted);Button(onClick={nav.navigate("auth")}){Text("Войти / регистрация")}}
    else{
        Text(user.name,fontWeight=FontWeight.Bold,fontSize=19.sp,color=Ink);Text(user.email,color=Muted);Text("Роль: ${user.role}",color=Muted)
        SectionCard("Кабинет предпринимателя","Управление вашим бизнесом",Icons.Default.Storefront){nav.navigate("business")}
        SectionCard("Уведомления","Центр событий",Icons.Default.Notifications){nav.navigate("notifications")}
        OutlinedButton(onClick=onLogout,modifier=Modifier.fillMaxWidth()){Text("Выйти из аккаунта")}
    }
}
@Composable internal fun AuthScreen(onDone:(SynqrUser?)->Unit)=Page{
    var signup by remember{mutableStateOf(false)};var role by remember{mutableStateOf("CLIENT")}
    var email by remember{mutableStateOf("")};var password by remember{mutableStateOf("")};var name by remember{mutableStateOf("")}
    var business by remember{mutableStateOf("")};var category by remember{mutableStateOf("Частные специалисты")};var city by remember{mutableStateOf("")};var phone by remember{mutableStateOf("")};var description by remember{mutableStateOf("")}
    var otp by remember{mutableStateOf(false)};var code by remember{mutableStateOf("")};var challenge by remember{mutableStateOf("")}
    var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf("")};val scope= rememberCoroutineScope()
    Text("SYNQR",fontSize=29.sp,fontWeight=FontWeight.Black,color=Ink);Text(if(otp)"Подтверждение почты" else if(signup)"Создать аккаунт" else if(challenge.isNotBlank())"Подтверждение входа" else "Вход в аккаунт",fontSize=22.sp,fontWeight=FontWeight.Bold,color=Ink)
    if(otp)Text("Введите шестизначный код из письма, отправленного на $email.",color=Muted)
    if(signup&&!otp){Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){FilterChip(selected=role=="CLIENT",onClick={role="CLIENT"},label={Text("Я клиент")});FilterChip(selected=role=="BUSINESS",onClick={role="BUSINESS"},label={Text("Я предприниматель")})}
        OutlinedTextField(name,{name=it},label={Text("Ваше имя")},modifier=Modifier.fillMaxWidth())
    }
    if(!otp&&challenge.isBlank()){
        OutlinedTextField(email,{email=it},label={Text("Email")},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(password,{password=it},label={Text("Пароль")},visualTransformation=PasswordVisualTransformation(),modifier=Modifier.fillMaxWidth())
    }
    if(signup&&role=="BUSINESS"&&!otp){
        Text("Данные карточки бизнеса",fontWeight=FontWeight.Bold,color=Ink)
        OutlinedTextField(business,{business=it},label={Text("Название бизнеса")},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(category,{category=it},label={Text("Категория (как на сайте)")},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(city,{city=it},label={Text("Город")},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(phone,{phone=it},label={Text("Телефон")},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(description,{description=it},label={Text("Описание (от 10 символов)")},modifier=Modifier.fillMaxWidth(),minLines=3)
    }
    if(otp||challenge.isNotBlank())OutlinedTextField(code,{code=it.filter(Char::isDigit).take(6)},label={Text(if(otp)"Код из письма" else "Код из Telegram")},modifier=Modifier.fillMaxWidth())
    if(error.isNotBlank())Text(error,color=Color.Red,fontSize=13.sp)
    Button(enabled=!busy&&if(otp||challenge.isNotBlank())code.length==6 else email.contains("@")&&password.length>=6&&(!signup||name.isNotBlank()),onClick={
        busy=true;error=""
        scope.launch{
            try{
                if(otp){
                    val u=Api.verifySignup(email,code,name)
                    if(role=="BUSINESS")Api.createBusiness(u,business,category,city,phone,description)
                    onDone(u)
                }else if(challenge.isNotBlank()){
                    onDone(Api.verifyTwoFactor(challenge,code))
                }else if(signup){
                    if(role=="BUSINESS"&&(business.length<2||city.isBlank()||phone.length<6||description.length<10))throw IllegalStateException("Заполните все данные карточки бизнеса.")
                    val u=Api.signup(email,password,name,role)
                    if(u==null){otp=true;error="Код подтверждения отправлен на почту."}
                    else{if(role=="BUSINESS")Api.createBusiness(u,business,category,city,phone,description);onDone(u)}
                }else onDone(Api.login(email,password))
            }catch(e:TwoFactorRequired){challenge=e.challengeId;error=e.message?:"Введите код из Telegram."}
            catch(e:Exception){error=e.message?:"Не удалось выполнить действие."}
            busy=false
        }
    },modifier=Modifier.fillMaxWidth()){Text(if(busy)"Подождите…" else if(otp)"Подтвердить почту" else if(challenge.isNotBlank())"Подтвердить вход" else if(signup)"Зарегистрироваться" else "Войти")}
    if(!otp&&challenge.isBlank())TextButton(onClick={signup=!signup;error=""}){Text(if(signup)"Уже есть аккаунт? Войти" else "Создать аккаунт")}
    if(otp||challenge.isNotBlank())TextButton(onClick={otp=false;challenge="";code="";error=""}){Text("Назад")}
}
@Composable internal fun BusinessCabinetScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("Мой бизнес",fontSize=26.sp,fontWeight=FontWeight.Black,color=Ink)
    if(user==null){Text("Войдите, чтобы открыть кабинет предпринимателя.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else{
        var rows by remember{mutableStateOf<List<Biz>>(emptyList())};var err by remember{mutableStateOf("")}
        LaunchedEffect(user.id){runCatching{Api.myBusinesses(user)}.onSuccess{rows=it}.onFailure{err=it.message?:"Ошибка"}}
        if(err.isNotBlank())Text(err,color=Color.Red)
        if(rows.isEmpty()&&err.isBlank())Text("У вас пока нет карточки бизнеса. Создайте её при регистрации предпринимателя.",color=Muted)
        rows.forEach{SectionCard(it.name,"${it.city} · ${it.address}",Icons.Default.Storefront){};Text("Статус: заявка отправлена / ${it.category}",color=Muted,fontSize=12.sp)}
    }
}
