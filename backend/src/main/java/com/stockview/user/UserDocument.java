package com.stockview.user;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "users")
public class UserDocument {
    @Id
    private String id;
    private String username;
    @Indexed(unique = true)
    private String email;
    private String password;
    private String avatar = "default.png";
    private List<StockEntry> stocks = new ArrayList<>();
    private Instant date = Instant.now();

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }
    public String getAvatar() { return avatar; }
    public void setAvatar(String avatar) { this.avatar = avatar; }
    public List<StockEntry> getStocks() { return stocks; }
    public void setStocks(List<StockEntry> stocks) { this.stocks = stocks; }
    public Instant getDate() { return date; }
    public void setDate(Instant date) { this.date = date; }

    public static class StockEntry {
        @Id
        @JsonProperty("_id")
        private String id = UUID.randomUUID().toString();
        private String stockSymbol;

        public StockEntry() {}
        public StockEntry(String stockSymbol) { this.stockSymbol = stockSymbol; }
        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getStockSymbol() { return stockSymbol; }
        public void setStockSymbol(String stockSymbol) { this.stockSymbol = stockSymbol; }
    }
}
