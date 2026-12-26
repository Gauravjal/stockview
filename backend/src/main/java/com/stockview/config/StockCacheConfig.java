package com.stockview.config;

import com.github.benmanes.caffeine.cache.Caffeine;
import java.time.Duration;
import java.util.List;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCache;
import org.springframework.cache.support.SimpleCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableCaching
public class StockCacheConfig {
    @Bean
    CacheManager cacheManager() {
        var manager = new SimpleCacheManager();
        manager.setCaches(List.of(
                stockCache("stockSearch", Duration.ofMinutes(5), 500),
                stockCache("stockQuote", Duration.ofSeconds(30), 500),
                stockCache("stockProfile", Duration.ofHours(24), 500),
                stockCache("alphaDailyHistory", Duration.ofMinutes(15), 50),
                stockCache("alphaEarnings", Duration.ofMinutes(15), 50),
                stockCache("stockNews", Duration.ofMinutes(5), 100),
                stockCache("stockFeatures", Duration.ofMinutes(15), 200),
                stockCache("marketStatus", Duration.ofSeconds(30), 50)));
        return manager;
    }

    private Cache stockCache(String name, Duration expiry, long maximumSize) {
        return new CaffeineCache(name, Caffeine.newBuilder()
                .expireAfterWrite(expiry)
                .maximumSize(maximumSize)
                .build(), false);
    }
}
