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

@Composable internal fun SyncoreScreen(user:SynqrUser?,nav:NavHostController)=Page{
    BrandHeader(nav);Text("SYNCORE",fontSize=28.sp,fontWeight=FontWeight.Black,color=Ink);Text("Операционная система бизнеса",color=Muted)
    if(user==null){Text("Войдите, чтобы открыть SYNCORE.");Button(onClick={nav.navigate("auth")}){Text("Войти")}}
    else{
        var businesses by remember{mutableStateOf<List<Biz>>(emptyList())};var selected by remember{mutableStateOf<Biz?>(null)}
        var tasks by remember{mutableStateOf<List<JSONObject>>(emptyList())};var finance by remember{mutableStateOf<List<JSONObject>>(emptyList())};var inventory by remember{mutableStateOf<List<JSONObject>>(emptyList())};var employees by remember{mutableStateOf<List<JSONObject>>(emptyList())};var shifts by remember{mutableStateOf<List<JSONObject>>(emptyList())};var budgets by remember{mutableStateOf<List<JSONObject>>(emptyList())};var debts by remember{mutableStateOf<List<JSONObject>>(emptyList())};var payrollPeriods by remember{mutableStateOf<List<JSONObject>>(emptyList())};var payrollItems by remember{mutableStateOf<List<JSONObject>>(emptyList())}
        var tab by remember{mutableIntStateOf(0)};var loading by remember{mutableStateOf(true)};var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf("")}
        var taskTitle by remember{mutableStateOf("")};var taskDesc by remember{mutableStateOf("")}
        var financeKind by remember{mutableStateOf("income")};var financeCategory by remember{mutableStateOf("Продажи")};var financeAmount by remember{mutableStateOf("")};var financeDesc by remember{mutableStateOf("")}
        var itemName by remember{mutableStateOf("")};var itemUnit by remember{mutableStateOf("шт.")};var itemQty by remember{mutableStateOf("0")};var itemMin by remember{mutableStateOf("0")};var itemCost by remember{mutableStateOf("0")}
        var employeeName by remember{mutableStateOf("")};var shiftDate by remember{mutableStateOf(java.time.LocalDate.now().toString())};var budgetKind by remember{mutableStateOf("expense")};var budgetCategory by remember{mutableStateOf("Операционные расходы")};var budgetAmount by remember{mutableStateOf("")};var budgetStart by remember{mutableStateOf(java.time.LocalDate.now().toString())};var budgetEnd by remember{mutableStateOf(java.time.LocalDate.now().plusDays(30).toString())};var debtDirection by remember{mutableStateOf("payable")};var debtCounterparty by remember{mutableStateOf("")};var debtAmount by remember{mutableStateOf("")};var debtDue by remember{mutableStateOf(java.time.LocalDate.now().plusDays(30).toString())};var payrollTitle by remember{mutableStateOf("Расчёт зарплаты")};var payrollStart by remember{mutableStateOf(java.time.LocalDate.now().withDayOfMonth(1).toString())};var payrollEnd by remember{mutableStateOf(java.time.LocalDate.now().toString())};var selectedPeriodId by remember{mutableStateOf("")};var payrollEmployeeId by remember{mutableStateOf("")};var payrollBase by remember{mutableStateOf("0")};var payrollCommission by remember{mutableStateOf("0")};var payrollBonus by remember{mutableStateOf("0")};var payrollDeduction by remember{mutableStateOf("0")};var openTime by remember{mutableStateOf("09:00")};var closeTime by remember{mutableStateOf("18:00")};var days by remember{mutableStateOf(setOf(1,2,3,4,5,6))}
        val scope= rememberCoroutineScope()
        LaunchedEffect(user.id){runCatching{Api.myBusinesses(user)}.onSuccess{businesses=it;selected=it.firstOrNull()}.onFailure{error=it.message?:"Ошибка"};loading=false}
        LaunchedEffect(selected?.id){val b=selected;if(b!=null){
            tasks=runCatching{Api.syncoreRows(user,b.id,"syncore_tasks")}.getOrDefault(emptyList())
            finance=runCatching{Api.syncoreRows(user,b.id,"syncore_finance_entries")}.getOrDefault(emptyList())
            inventory=runCatching{Api.syncoreRows(user,b.id,"syncore_inventory_items")}.getOrDefault(emptyList())
            employees=runCatching{Api.syncoreRows(user,b.id,"employees")}.getOrDefault(emptyList());shifts=runCatching{Api.syncoreRows(user,b.id,"syncore_shift_days")}.getOrDefault(emptyList());budgets=runCatching{Api.syncoreRows(user,b.id,"syncore_budgets")}.getOrDefault(emptyList());debts=runCatching{Api.syncoreRows(user,b.id,"syncore_debts")}.getOrDefault(emptyList());payrollPeriods=runCatching{Api.syncoreRows(user,b.id,"syncore_payroll_periods")}.getOrDefault(emptyList());payrollItems=runCatching{Api.syncoreRows(user,b.id,"syncore_payroll_items")}.getOrDefault(emptyList());selectedPeriodId=payrollPeriods.firstOrNull()?.optString("id")?:""
            openTime="09:00";closeTime="18:00"
        }}
        if(loading)CircularProgressIndicator()
        if(error.isNotBlank())Text(error,color=Color.Red)
        if(businesses.isEmpty()&&!loading)Text("Для SYNCORE нужна карточка бизнеса.",color=Muted)
        if(businesses.size>1)businesses.forEach{FilterChip(selected=selected?.id==it.id,onClick={selected=it},label={Text(it.name)})}
        selected?.let{b->
            Text(b.name,fontSize=20.sp,fontWeight=FontWeight.Bold,color=Ink)
            Row(horizontalArrangement=Arrangement.spacedBy(5.dp)){
                listOf("Обзор","Команда","Часы","Финансы","Склад","Задачи","Смены","Зарплата","Бюджет","Долги").forEachIndexed{i,label->FilterChip(selected=tab==i,onClick={tab=i},label={Text(label,fontSize=11.sp)})}
            }
            when(tab){
                0->{
                    val income=finance.filter{it.optString("kind")=="income"}.sumOf{it.optDouble("amount")}
                    val expense=finance.filter{it.optString("kind")!="income"}.sumOf{it.optDouble("amount")}
                    SectionCard("Команда","Активных сотрудников: ${employees.count{it.optBoolean("is_active",true)}}",Icons.Default.Groups){}
                    SectionCard("Задачи","Всего: ${tasks.size} · выполнено: ${tasks.count{it.optString("status")=="done"}}",Icons.Default.TaskAlt){tab=5}
                    SectionCard("Доходы","${income.toLong()} ₽",Icons.Default.TrendingUp){}
                    SectionCard("Расходы","${expense.toLong()} ₽ · баланс ${(income-expense).toLong()} ₽",Icons.Default.AccountBalanceWallet){tab=3}
                    SectionCard("Склад","Позиции: ${inventory.size}",Icons.Default.Inventory2){tab=4}
                }
                1->{
                    Text("Команда",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink)
                    employees.forEach{e->SectionCard(e.optString("name","Сотрудник"),if(e.optBoolean("is_active",true))"Активен" else "Неактивен",Icons.Default.Person){}}
                    OutlinedTextField(employeeName,{employeeName=it},label={Text("Имя сотрудника")},modifier=Modifier.fillMaxWidth())
                    Button(enabled=!busy&&employeeName.isNotBlank(),onClick={busy=true;scope.launch{runCatching{Api.syncoreAddEmployee(user,b.id,employeeName)}.onSuccess{employees=Api.syncoreRows(user,b.id,"employees");employeeName=""}.onFailure{error=it.message?:"Ошибка"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Добавить сотрудника")}
                }
                2->{
                    Text("Рабочее расписание",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink)
                    OutlinedTextField(openTime,{openTime=it},label={Text("Открытие (ЧЧ:ММ)")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(closeTime,{closeTime=it},label={Text("Закрытие (ЧЧ:ММ)")},modifier=Modifier.fillMaxWidth())
                    Row(horizontalArrangement=Arrangement.spacedBy(4.dp)){listOf("Пн","Вт","Ср","Чт","Пт","Сб","Вс").forEachIndexed{i,d->FilterChip(selected=days.contains(i+1),onClick={days=if(days.contains(i+1))days-(i+1) else days+(i+1)},label={Text(d)})}}
                    Button(enabled=!busy&&days.isNotEmpty(),onClick={busy=true;scope.launch{runCatching{Api.syncoreUpdateSchedule(user,b.id,days.toList(),openTime,closeTime)}.onSuccess{error="Расписание сохранено"}.onFailure{error=it.message?:"Не удалось сохранить"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Сохранить расписание")}
                }
                3->{
                    Text("Финансы",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink)
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){FilterChip(selected=financeKind=="income",onClick={financeKind="income"},label={Text("Доход")});FilterChip(selected=financeKind=="expense",onClick={financeKind="expense"},label={Text("Расход")})}
                    OutlinedTextField(financeCategory,{financeCategory=it},label={Text("Категория")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(financeAmount,{financeAmount=it.filter{ch->ch.isDigit()||ch=='.'||ch==','}},label={Text("Сумма ₽")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(financeDesc,{financeDesc=it},label={Text("Описание")},modifier=Modifier.fillMaxWidth())
                    Button(enabled=!busy&&financeAmount.replace(',','.').toDoubleOrNull()?.let{it>0}==true,onClick={busy=true;scope.launch{runCatching{Api.syncoreAddFinance(user,b.id,financeKind,financeCategory,financeAmount.replace(',','.').toDouble(),financeDesc)}.onSuccess{finance=Api.syncoreRows(user,b.id,"syncore_finance_entries");financeAmount="";financeDesc=""}.onFailure{error=it.message?:"Ошибка"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Добавить операцию")}
                    finance.forEach{e->SectionCard(e.optString("category"),"${e.optString("occurred_on")} · ${e.optDouble("amount")} ₽ · ${e.optString("kind")}",Icons.Default.ReceiptLong){}}
                }
                4->{
                    Text("Склад",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink)
                    OutlinedTextField(itemName,{itemName=it},label={Text("Наименование")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(itemUnit,{itemUnit=it},label={Text("Единица (шт., л, кг)")},modifier=Modifier.fillMaxWidth())
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){OutlinedTextField(itemQty,{itemQty=it},label={Text("Остаток")},modifier=Modifier.weight(1f));OutlinedTextField(itemMin,{itemMin=it},label={Text("Мин.")},modifier=Modifier.weight(1f))}
                    OutlinedTextField(itemCost,{itemCost=it},label={Text("Себестоимость единицы")},modifier=Modifier.fillMaxWidth())
                    Button(enabled=!busy&&itemName.isNotBlank()&&itemQty.toDoubleOrNull()!=null,onClick={busy=true;scope.launch{runCatching{Api.syncoreAddInventory(user,b.id,itemName,itemUnit,itemQty.toDouble(),itemMin.toDoubleOrNull()?:0.0,itemCost.toDoubleOrNull()?:0.0)}.onSuccess{inventory=Api.syncoreRows(user,b.id,"syncore_inventory_items");itemName=""}.onFailure{error=it.message?:"Ошибка"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Добавить позицию")}
                    inventory.forEach{i->SectionCard(i.optString("name"),"${i.optDouble("quantity")} ${i.optString("unit")} · минимум ${i.optDouble("min_quantity")}",Icons.Default.Inventory2){}}
                }
                5->{
                    Text("Задачи",fontWeight=FontWeight.Bold,fontSize=20.sp,color=Ink)
                    OutlinedTextField(taskTitle,{taskTitle=it},label={Text("Название задачи")},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(taskDesc,{taskDesc=it},label={Text("Описание")},modifier=Modifier.fillMaxWidth())
                    Button(enabled=!busy&&taskTitle.isNotBlank(),onClick={busy=true;scope.launch{runCatching{Api.syncoreAddTask(user,b.id,taskTitle,taskDesc,"normal")}.onSuccess{tasks=Api.syncoreRows(user,b.id,"syncore_tasks");taskTitle="";taskDesc=""}.onFailure{error=it.message?:"Ошибка"};busy=false}},modifier=Modifier.fillMaxWidth()){Text("Создать задачу")}
                    tasks.forEach{t->SectionCard(t.optString("title"),"${t.optString("status")} · ${t.optString("priority")}",Icons.Default.TaskAlt){}
                        if(t.optString("status")!="done")TextButton(onClick={scope.launch{runCatching{Api.syncoreCompleteTask(user,t.optString("id"))}.onSuccess{tasks=Api.syncoreRows(user,b.id,"syncore_tasks")}.onFailure{error=it.message?:"Ошибка"}}}){Text("Завершить задачу")}
                    }
                }
            }
        }
    }
}
