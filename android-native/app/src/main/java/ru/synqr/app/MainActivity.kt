package ru.synqr.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import androidx.navigation.compose.*

private val Blue = Color(0xFF155EEF)
private val Teal = Color(0xFF12B8A6)
private val Ink = Color(0xFF101828)
private val Canvas = Color(0xFFF5F8FF)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { SynqrApp() }
    }
}

private data class Tab(val route: String, val label: String, val icon: androidx.compose.ui.graphics.vector.ImageVector)

@Composable
private fun SynqrApp() {
    val nav = rememberNavController()
    val tabs = listOf(
        Tab("home", "Главная", Icons.Default.Home),
        Tab("catalog", "Каталог", Icons.Default.Storefront),
        Tab("bookings", "Записи", Icons.Default.CalendarMonth),
        Tab("profile", "Профиль", Icons.Default.Person)
    )
    MaterialTheme(colorScheme = lightColorScheme(primary = Blue, secondary = Teal, background = Canvas, surface = Color.White)) {
        Scaffold(
            containerColor = Canvas,
            bottomBar = {
                NavigationBar(containerColor = Color.White) {
                    val current = nav.currentBackStackEntryAsState().value?.destination?.route
                    tabs.forEach { tab ->
                        NavigationBarItem(
                            selected = current == tab.route,
                            onClick = { nav.navigate(tab.route) { launchSingleTop = true; popUpTo("home") { saveState = true }; restoreState = true } },
                            icon = { Icon(tab.icon, contentDescription = tab.label) },
                            label = { Text(tab.label, fontSize = 11.sp) }
                        )
                    }
                }
            }
        ) { padding ->
            NavHost(navController = nav, startDestination = "home", modifier = Modifier.padding(padding)) {
                composable("home") { HomeScreen(nav) }
                composable("catalog") { CatalogScreen(nav) }
                composable("search") { SearchScreen() }
                composable("bookings") { SimpleScreen("Мои записи", "Запланированные и завершённые визиты.") }
                composable("profile") { ProfileScreen(nav) }
                composable("business") { SimpleScreen("Кабинет предпринимателя", "Карточка бизнеса, услуги, расписание и управление записями.") }
                composable("notifications") { SimpleScreen("Уведомления", "Системные уведомления и события по записям.") }
                composable("admin") { SimpleScreen("Администрирование", "Раздел для аккаунтов с правами администратора.") }
                composable("business/{slug}") { entry -> SimpleScreen("Карточка бизнеса", "Бизнес: ${entry.arguments?.getString("slug") ?: ""}") }
            }
        }
    }
}

@Composable
private fun Page(content: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.fillMaxSize().background(Canvas).padding(horizontal = 18.dp, vertical = 16.dp), content = content)
}

@Composable
private fun BrandHeader() {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text("SYN", color = Ink, fontSize = 25.sp, fontWeight = FontWeight.Black)
        Text("Q", color = Blue, fontSize = 25.sp, fontWeight = FontWeight.Black)
        Text("R", color = Teal, fontSize = 25.sp, fontWeight = FontWeight.Black)
        Spacer(Modifier.weight(1f))
        IconButton(onClick = {}) { Icon(Icons.Default.NotificationsNone, contentDescription = "Уведомления", tint = Ink) }
    }
}

@Composable
private fun HomeScreen(nav: NavHostController) = Page {
    BrandHeader()
    Spacer(Modifier.height(20.dp))
    Text("Всё для бизнеса —\nв одном QR", fontSize = 28.sp, lineHeight = 34.sp, fontWeight = FontWeight.Bold, color = Ink)
    Spacer(Modifier.height(8.dp))
    Text("Находите услуги, записывайтесь и управляйте бизнесом без звонков.", color = Color(0xFF667085), fontSize = 14.sp)
    Spacer(Modifier.height(22.dp))
    Surface(shape = RoundedCornerShape(22.dp), color = Blue, modifier = Modifier.fillMaxWidth().clickable { nav.navigate("catalog") }) {
        Column(Modifier.padding(20.dp)) {
            Text("Найти услугу", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 20.sp)
            Text("Каталог компаний и специалистов", color = Color.White.copy(alpha = .85f))
            Spacer(Modifier.height(12.dp))
            Row(verticalAlignment = Alignment.CenterVertically) { Text("Открыть каталог", color = Color.White, fontWeight = FontWeight.SemiBold); Spacer(Modifier.weight(1f)); Icon(Icons.Default.ArrowForward, null, tint = Color.White) }
        }
    }
    Spacer(Modifier.height(18.dp))
    SectionCard("Я предприниматель", "Создать или открыть кабинет бизнеса", Icons.Default.Storefront) { nav.navigate("business") }
    SectionCard("Мои записи", "Планируемые и завершённые визиты", Icons.Default.CalendarMonth) { nav.navigate("bookings") }
    SectionCard("Уведомления", "Важные события и обновления", Icons.Default.Notifications) { nav.navigate("notifications") }
}

@Composable
private fun CatalogScreen(nav: NavHostController) = Page {
    BrandHeader()
    Spacer(Modifier.height(12.dp))
    Text("Каталог бизнесов", fontSize = 25.sp, fontWeight = FontWeight.Bold, color = Ink)
    Spacer(Modifier.height(12.dp))
    var search by remember { mutableStateOf("") }
    OutlinedTextField(search, { search = it; nav.navigate("search") }, modifier = Modifier.fillMaxWidth(), placeholder = { Text("Найти бизнес или услугу") }, leadingIcon = { Icon(Icons.Default.Search, null) }, shape = RoundedCornerShape(16.dp))
    Spacer(Modifier.height(18.dp))
    Text("Популярные категории", fontWeight = FontWeight.Bold, color = Ink, fontSize = 17.sp)
    Spacer(Modifier.height(10.dp))
    listOf("Салоны красоты", "Барбершопы", "Здоровье и wellness", "Автосервисы", "Образование", "Спорт", "Ремонт").forEach { label ->
        SectionCard(label, "Открыть список компаний", Icons.Default.ArrowOutward) { nav.navigate("search") }
    }
    Text("Следующий этап — загрузка карточек из общей базы SYNQR.", color = Color(0xFF667085), fontSize = 12.sp)
}

@Composable
private fun SearchScreen() = Page {
    BrandHeader()
    Text("Поиск", fontSize = 25.sp, fontWeight = FontWeight.Bold, color = Ink)
    var query by remember { mutableStateOf("") }
    OutlinedTextField(query, { query = it }, modifier = Modifier.fillMaxWidth(), placeholder = { Text("Бизнес или услуга") }, leadingIcon = { Icon(Icons.Default.Search, null) })
    Spacer(Modifier.height(10.dp))
    Text("Поиск по опубликованным карточкам бизнеса подключается к Supabase.", color = Color(0xFF667085))
}

@Composable
private fun ProfileScreen(nav: NavHostController) = Page {
    BrandHeader()
    Text("Профиль", fontSize = 25.sp, fontWeight = FontWeight.Bold, color = Ink)
    Spacer(Modifier.height(8.dp))
    Text("Войдите в SYNQR, чтобы управлять записями и данными профиля.", color = Color(0xFF667085))
    Spacer(Modifier.height(16.dp))
    SectionCard("Кабинет предпринимателя", "Управление бизнесом", Icons.Default.Storefront) { nav.navigate("business") }
    SectionCard("Уведомления", "События и статусы записей", Icons.Default.Notifications) { nav.navigate("notifications") }
    SectionCard("Администрирование", "Для сотрудников SYNQR", Icons.Default.AdminPanelSettings) { nav.navigate("admin") }
}

@Composable
private fun SimpleScreen(title: String, subtitle: String) = Page {
    BrandHeader()
    Spacer(Modifier.height(18.dp))
    Text(title, fontSize = 25.sp, fontWeight = FontWeight.Bold, color = Ink)
    Spacer(Modifier.height(8.dp))
    Text(subtitle, color = Color(0xFF667085), fontSize = 14.sp)
}

@Composable
private fun SectionCard(title: String, subtitle: String, icon: androidx.compose.ui.graphics.vector.ImageVector, onClick: () -> Unit) {
    Surface(modifier = Modifier.fillMaxWidth().padding(bottom = 10.dp).clickable(onClick = onClick), shape = RoundedCornerShape(18.dp), color = Color.White, shadowElevation = 1.dp) {
        Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Surface(shape = RoundedCornerShape(13.dp), color = Blue.copy(alpha = .09f)) {
                Box(Modifier.size(44.dp), contentAlignment = Alignment.Center) { Icon(icon, null, tint = Blue) }
            }
            Spacer(Modifier.width(13.dp))
            Column(Modifier.weight(1f)) {
                Text(title, color = Ink, fontWeight = FontWeight.SemiBold)
                Text(subtitle, color = Color(0xFF667085), fontSize = 12.sp)
            }
            Icon(Icons.Default.ChevronRight, null, tint = Color(0xFF98A2B3))
        }
    }
}
