package ru.synqr.app

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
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
        var tab by remember{mutableIntStateOf(0)}
        var directory by remember{mutableStateOf<List<JSONObject>>(emptyList())}
        var businesses by remember{mutableStateOf<List<Biz>>(emptyList())}
        var mine by remember{mutableStateOf<List<Biz>>(emptyList())}
        var groups by remember{mutableStateOf<List<JSONObject>>(emptyList())}
        var members by remember{mutableStateOf<List<JSONObject>>(emptyList())}
        var staff by remember{mutableStateOf<List<JSONObject>>(emptyList())}
        var links by remember{mutableStateOf<List<JSONObject>>(emptyList())}
        var syname by remember{mutableStateOf("")};var displayName by remember{mutableStateOf(user.name)};var bio by remember{mutableStateOf("")};var visibility by remember{mutableStateOf("public")}
        var groupName by remember{mutableStateOf("")};var groupDesc by remember{mutableStateOf("")};var inviteBiz by remember{mutableStateOf("")};var selectedGroup by remember{mutableStateOf("")}
        var staffSyname by remember{mutableStateOf("")};var staffRole by remember{mutableStateOf("manager")}
        var fusionFrom by remember{mutableStateOf("")};var fusionTo by remember{mutableStateOf("")};var search by remember{mutableStateOf("")}
        var loading by remember{mutableStateOf(true)};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")};var error by remember{mutableStateOf("")}
        val scope= rememberCoroutineScope()
        suspend fun refresh(){
            directory=Api.nexusDirectory();businesses=Api.businesses();mine=Api.myBusinesses(user);groups=Api.nexusGroups(user);members=Api.groupMembers(user);staff=Api.groupStaff(user);links=Api.nexusLinks(user)
            val p=Api.nexusProfile(user);syname=p.optString("syname");displayName=p.optString("display_name",user.name);bio=p.optString("bio");visibility=p.optString("visibility","public")
            if(selectedGroup.isBlank())selectedGroup=groups.firstOrNull()?.optString("id").orEmpty()
        }
        LaunchedEffect(user.id){runCatching{refresh()}.onFailure{error=it.message?:"Ошибка загрузки NEXUS"};loading=false}
        Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(5.dp)){listOf("Профили","Бизнесы","LOOPA","FUSION","CLUSTER","SYNAME").forEachIndexed{i,label->FilterChip(selected=tab==i,onClick={tab=i},label={Text(label,fontSize=11.sp)})}}
        if(loading)CircularProgressIndicator()
        if(message.isNotBlank())Text(message,color=if(message.startsWith("Сохранено")||message.startsWith("Запрос")||message.contains("отправлено")||message.contains("создан"))Teal else Color.Red)
        if(error.isNotBlank())Text(error,color=Color.Red)
        when(tab){
            0->{
                OutlinedTextField(search,{search=it},label={Text("Поиск по SYNAME и имени")},modifier=Modifier.fillMaxWidth())
                directory.filter{it.optString("syname").contains(search,true)||it.optString("display_name").contains(search,true)}.forEach{m->SectionCard(m.optString("display_name"),"@${m.optString("syname")} · ${m.optString("bio")}",Icons.Default.AccountCircle){nav.navigate("member/${m.optString("syname")}")}}
            }
            1->{
                Text("Каталог компаний",fontWeight=FontWeight.Bold,color=Ink)
                businesses.forEach{b->SectionCard(b.name,"${b.category} · ${b.city}",Icons.Default.Storefront){nav.navigate("business/${b.id}")}}
            }
            2->{
                Text("LOOPA · постоянные клиенты",fontWeight=FontWeight.Bold,color=Ink)
                Text("Запрос на связь отправляется бизнесу и становится активным только после его подтверждения.",color=Muted,fontSize=12.sp)
                OutlinedTextField(search,{search=it},label={Text("Название или город")},modifier=Modifier.fillMaxWidth())
                businesses.filter{it.name.contains(search,true)||it.city.contains(search,true)}.filter{b->links.none{it.optString("kind")=="loopa"&&it.optString("to_business_id")==b.id&&it.optString("from_user_id")==user.id}}.take(30).forEach{b->
                    SectionCard(b.name,b.city,Icons.Default.Storefront){}
                    OutlinedButton(enabled=!busy,onClick={busy=true;scope.launch{runCatching{Api.requestNexusLink(user,b.id)}.onSuccess{message="Запрос LOOPA отправлен";refresh()}.onFailure{message=it.message?:"Не удалось отправить запрос"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Отправить запрос")}
                }
                Text("Мои запросы",fontWeight=FontWeight.Bold,color=Ink)
                links.filter{it.optString("kind")=="loopa"&&it.optString("from_user_id")==user.id}.forEach{l->SectionCard(businesses.firstOrNull{it.id==l.optString("to_business_id")}?.name?:"Бизнес",l.optString("status"),Icons.Default.Link){}}
                val myIds=mine.map{it.id}.toSet()
                links.filter{it.optString("kind")=="loopa"&&it.optString("to_business_id") in myIds&&it.optString("status")=="pending"}.forEach{l->
                    SectionCard("Входящий запрос LOOPA",mine.firstOrNull{it.id==l.optString("to_business_id")}?.name.orEmpty(),Icons.Default.PersonAdd){}
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
                        Button(enabled=!busy,onClick={busy=true;scope.launch{runCatching{Api.answerNexusLink(user,l.optString("id"),"accepted")}.onSuccess{message="Связь LOOPA подтверждена";refresh()}.onFailure{message=it.message?:"Ошибка"};busy=false}}){Text("Принять")}
                        OutlinedButton(enabled=!busy,onClick={busy=true;scope.launch{runCatching{Api.answerNexusLink(user,l.optString("id"),"declined")}.onSuccess{message="Запрос отклонён";refresh()}.onFailure{message=it.message?:"Ошибка"};busy=false}}){Text("Отклонить")}
                    }
                }
            }
            3->{
                Text("FUSION · партнёрства",fontWeight=FontWeight.Bold,color=Ink)
                Text("Предлагайте совместные акции и мероприятия. Связь появляется после согласия обеих сторон.",color=Muted,fontSize=12.sp)
                mine.forEach{b->FilterChip(selected=fusionFrom==b.id,onClick={fusionFrom=b.id},label={Text("От: ${b.name}")})}
                businesses.filter{b->mine.none{it.id==b.id}}.forEach{b->FilterChip(selected=fusionTo==b.id,onClick={fusionTo=b.id},label={Text("С: ${b.name}")})}
                Button(enabled=!busy&&fusionFrom.isNotBlank()&&fusionTo.isNotBlank()&&fusionFrom!=fusionTo,onClick={busy=true;scope.launch{runCatching{Api.createFusion(user,fusionFrom,fusionTo)}.onSuccess{message="Предложение FUSION отправлено";fusionTo="";refresh()}.onFailure{message=it.message?:"Не удалось отправить"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Отправить предложение")}
                val myIds=mine.map{it.id}.toSet()
                links.filter{it.optString("kind")=="fusion"&&(it.optString("from_business_id") in myIds||it.optString("to_business_id") in myIds)}.forEach{l->
                    val incoming=l.optString("to_business_id") in myIds&&l.optString("status")=="pending"
                    val other=if(l.optString("from_business_id") in myIds)l.optString("to_business_id") else l.optString("from_business_id")
                    SectionCard("Партнёрство",businesses.firstOrNull{it.id==other}?.name.orEmpty()+" · "+l.optString("status"),Icons.Default.Link){}
                    if(incoming)Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
                        Button(enabled=!busy,onClick={busy=true;scope.launch{runCatching{Api.answerNexusLink(user,l.optString("id"),"accepted")}.onSuccess{message="Партнёрство принято";refresh()}.onFailure{message=it.message?:"Ошибка"};busy=false}}){Text("Принять")}
                        OutlinedButton(enabled=!busy,onClick={busy=true;scope.launch{runCatching{Api.answerNexusLink(user,l.optString("id"),"declined")}.onSuccess{message="Предложение отклонено";refresh()}.onFailure{message=it.message?:"Ошибка"};busy=false}}){Text("Отклонить")}
                    }
                }
            }
            4->{
                Text("CLUSTER · группы бизнесов",fontWeight=FontWeight.Bold,color=Ink)
                Text("Объединяйте компании, не смешивая клиентские данные и финансы отдельных бизнесов.",color=Muted,fontSize=12.sp)
                OutlinedTextField(groupName,{groupName=it},label={Text("Название группы")},modifier=Modifier.fillMaxWidth())
                OutlinedTextField(groupDesc,{groupDesc=it},label={Text("Описание")},modifier=Modifier.fillMaxWidth())
                Button(enabled=!busy&&groupName.trim().length>=2&&mine.isNotEmpty(),onClick={busy=true;scope.launch{runCatching{Api.createNexusGroup(user,groupName,groupDesc);refresh();message="CLUSTER создан";groupName="";groupDesc=""}.onFailure{message=it.message?:"Не удалось создать группу"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Создать группу")}
                groups.forEach{g->
                    val gid=g.optString("id");val owner=g.optString("owner_id")==user.id
                    SectionCard(g.optString("name"),g.optString("description"),Icons.Default.Groups){}
                    members.filter{it.optString("group_id")==gid}.forEach{m->
                        val biz=businesses.firstOrNull{it.id==m.optString("business_id")}?:mine.firstOrNull{it.id==m.optString("business_id")}
                        SectionCard(biz?.name?:"Бизнес",m.optString("status")+" · "+m.optString("role"),Icons.Default.Storefront){}
                        if(owner&&m.optString("status")=="active")TextButton(enabled=!busy,onClick={busy=true;scope.launch{runCatching{Api.removeGroupBusiness(user,m.optString("id"))}.onSuccess{refresh();message="Бизнес удалён из CLUSTER"}.onFailure{message=it.message?:"Ошибка"};busy=false}}){Text("Убрать из группы")}
                        if(owner&&m.optString("status")=="pending")Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
                            Button(enabled=!busy,onClick={busy=true;scope.launch{runCatching{Api.answerGroupBusiness(user,m.optString("id"),"active")}.onSuccess{refresh();message="Бизнес добавлен в CLUSTER"}.onFailure{message=it.message?:"Ошибка"};busy=false}}){Text("Принять")}
                            OutlinedButton(enabled=!busy,onClick={busy=true;scope.launch{runCatching{Api.answerGroupBusiness(user,m.optString("id"),"declined")}.onSuccess{refresh()}.onFailure{message=it.message?:"Ошибка"};busy=false}}){Text("Отклонить")}
                        }
                    }
                    if(owner){
                        if(businesses.isNotEmpty())Row(horizontalArrangement=Arrangement.spacedBy(6.dp)){
                            businesses.forEach{b->FilterChip(selected=inviteBiz==b.id,onClick={inviteBiz=b.id},label={Text(b.name,fontSize=10.sp)})}
                        }
                        Button(enabled=!busy&&inviteBiz.isNotBlank(),onClick={busy=true;scope.launch{runCatching{Api.inviteGroupBusiness(user,gid,inviteBiz)}.onSuccess{refresh();message="Приглашение бизнесу отправлено";inviteBiz=""}.onFailure{message=it.message?:"Ошибка"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Пригласить бизнес")}
                        OutlinedTextField(staffSyname,{staffSyname=it.lowercase().filter{ch->ch.isLetterOrDigit()||ch=='_'}.take(24)},label={Text("SYNAME сотрудника")},modifier=Modifier.fillMaxWidth())
                        Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){FilterChip(selected=staffRole=="manager",onClick={staffRole="manager"},label={Text("Менеджер")});FilterChip(selected=staffRole=="viewer",onClick={staffRole="viewer"},label={Text("Наблюдатель")})}
                        Button(enabled=!busy&&staffSyname.length>=3,onClick={busy=true;scope.launch{runCatching{Api.inviteGroupStaff(user,gid,staffSyname,staffRole)}.onSuccess{refresh();message="Приглашение в команду отправлено";staffSyname=""}.onFailure{message=it.message?:"Ошибка"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Пригласить участника")}
                        staff.filter{it.optString("group_id")==gid}.forEach{s->val person=directory.firstOrNull{it.optString("user_id")==s.optString("user_id")}
                            SectionCard(person?.optString("display_name")?.ifBlank{ "@"+person.optString("syname") }?:"Участник",s.optString("role")+" · "+s.optString("status"),Icons.Default.Person){}
                            if(s.optString("status")=="active")Row{FilterChip(selected=s.optString("role")=="manager",onClick={scope.launch{runCatching{Api.updateGroupStaffRole(user,s.optString("id"),"manager");refresh()}}},label={Text("Менеджер")});FilterChip(selected=s.optString("role")=="viewer",onClick={scope.launch{runCatching{Api.updateGroupStaffRole(user,s.optString("id"),"viewer");refresh()}}},label={Text("Наблюдатель")});TextButton(onClick={scope.launch{runCatching{Api.removeGroupStaff(user,s.optString("id"));refresh()}}}){Text("Удалить")}}
                        }
                    }
                }
                staff.filter{it.optString("user_id")==user.id&&it.optString("status")=="pending"}.forEach{s->
                    SectionCard("Приглашение в CLUSTER",s.optString("role"),Icons.Default.Groups){}
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
                        Button(enabled=!busy,onClick={busy=true;scope.launch{runCatching{Api.answerGroupStaff(user,s.optString("id"),"active")}.onSuccess{refresh();message="Вы присоединились к CLUSTER"}.onFailure{message=it.message?:"Ошибка"};busy=false}}){Text("Принять")}
                        OutlinedButton(enabled=!busy,onClick={busy=true;scope.launch{runCatching{Api.answerGroupStaff(user,s.optString("id"),"declined")}.onSuccess{refresh()}.onFailure{message=it.message?:"Ошибка"};busy=false}}){Text("Отклонить")}
                    }
                }
            }
            5->{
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
