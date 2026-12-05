package ru.synqr.app

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.*
import androidx.navigation.NavHostController
import kotlinx.coroutines.launch
import org.json.JSONObject

@Composable internal fun NexusScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("NEXUS",fontSize=28.sp,fontWeight=FontWeight.Black,color=Ink);Text("Социальная и деловая сеть SYNQR",color=Muted)
    if(user==null){Text("Войдите, чтобы пользоваться NEXUS.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else{
        var tab by remember{mutableIntStateOf(0)};var directory by remember{mutableStateOf<List<JSONObject>>(emptyList())};var businesses by remember{mutableStateOf<List<Biz>>(emptyList())};var groups by remember{mutableStateOf<List<JSONObject>>(emptyList())}
        var syname by remember{mutableStateOf("")};var displayName by remember{mutableStateOf(user.name)};var bio by remember{mutableStateOf("")};var visibility by remember{mutableStateOf("public")}
        var groupName by remember{mutableStateOf("")};var groupDesc by remember{mutableStateOf("")};var search by remember{mutableStateOf("")}
        var loading by remember{mutableStateOf(true)};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")};val scope= rememberCoroutineScope()
        LaunchedEffect(user.id){runCatching{Api.nexusProfile(user)}.onSuccess{syname=it.optString("syname");displayName=it.optString("display_name",user.name);bio=it.optString("bio");visibility=it.optString("visibility","public")};directory=runCatching{Api.nexusDirectory()}.getOrDefault(emptyList());businesses=runCatching{Api.businesses()}.getOrDefault(emptyList());groups=runCatching{Api.nexusGroups(user)}.getOrDefault(emptyList());loading=false}
        Row(horizontalArrangement=Arrangement.spacedBy(5.dp)){listOf("Профили","Бизнесы","Группы","Мой SYNAME").forEachIndexed{i,label->FilterChip(selected=tab==i,onClick={tab=i},label={Text(label,fontSize=11.sp)})}}
        if(loading)CircularProgressIndicator()
        if(message.isNotBlank())Text(message,color=if(message.startsWith("Сохранено")||message.startsWith("Запрос"))Teal else Color.Red)
        when(tab){
            0->{
                OutlinedTextField(search,{search=it},label={Text("Поиск по SYNAME и имени")},modifier=Modifier.fillMaxWidth())
                directory.filter{it.optString("syname").contains(search,true)||it.optString("display_name").contains(search,true)}.forEach{m->SectionCard(m.optString("display_name"),"@${m.optString("syname")} · ${m.optString("bio")}",Icons.Default.AccountCircle){}}
            }
            1->{
                Text("Каталог компаний",fontWeight=FontWeight.Bold,color=Ink)
                businesses.forEach{b->SectionCard(b.name,"${b.category} · ${b.city}",Icons.Default.Storefront){}
                    OutlinedButton(enabled=!busy,onClick={busy=true;scope.launch{runCatching{Api.requestNexusLink(user,b.id)}.onSuccess{message="Запрос LoopA отправлен компании ${b.name}"}.onFailure{message=it.message?:"Не удалось отправить запрос"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Связаться через LoopA")}
                }
            }
            2->{
                Text("Бизнес-группы",fontWeight=FontWeight.Bold,color=Ink)
                groups.forEach{g->SectionCard(g.optString("name"),g.optString("description"),Icons.Default.Groups){}}
                OutlinedTextField(groupName,{groupName=it},label={Text("Название группы")},modifier=Modifier.fillMaxWidth())
                OutlinedTextField(groupDesc,{groupDesc=it},label={Text("Описание")},modifier=Modifier.fillMaxWidth())
                Button(enabled=!busy&&groupName.trim().length>=2,onClick={busy=true;scope.launch{runCatching{Api.createNexusGroup(user,groupName,groupDesc)}.onSuccess{groups=Api.nexusGroups(user);groupName="";groupDesc="";message="Группа создана"}.onFailure{message=it.message?:"Не удалось создать группу"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Создать группу")}
            }
            3->{
                Text("Публичный профиль SYNAME",fontWeight=FontWeight.Bold,color=Ink)
                OutlinedTextField(syname,{syname=it.lowercase().filter{ch->ch.isLetterOrDigit()||ch=='_'}.take(24)},label={Text("SYNAME (3–24 символа)")},modifier=Modifier.fillMaxWidth())
                OutlinedTextField(displayName,{displayName=it},label={Text("Отображаемое имя")},modifier=Modifier.fillMaxWidth())
                OutlinedTextField(bio,{bio=it.take(240)},label={Text("О себе")},modifier=Modifier.fillMaxWidth(),minLines=3)
                Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){FilterChip(selected=visibility=="public",onClick={visibility="public"},label={Text("Публичный")});FilterChip(selected=visibility=="private",onClick={visibility="private"},label={Text("Приватный")})}
                Button(enabled=!busy&&syname.matches(Regex("[a-z0-9_]{3,24}"))&&displayName.trim().length>=2,onClick={busy=true;scope.launch{runCatching{Api.saveNexusProfile(user,syname,displayName,bio,visibility)}.onSuccess{message="Сохранено: @$syname"}.onFailure{message=it.message?:"Не удалось сохранить SYNAME"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Сохранить SYNAME")}
            }
        }
    }
}
