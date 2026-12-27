package com.stockview.profile;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "profiles")
public class ProfileDocument {
    @Id
    private String id;
    @Indexed(unique = true)
    private String user;
    private String company;
    private String website;
    private String location;
    private String status;
    private List<String> skills = new ArrayList<>();
    private String bio;
    private String mobile;
    private String githubusername;
    private Map<String, String> social = new LinkedHashMap<>();
    private List<Map<String, Object>> experience = new ArrayList<>();
    private List<Map<String, Object>> education = new ArrayList<>();
    private Instant date = Instant.now();

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getUser() { return user; }
    public void setUser(String user) { this.user = user; }
    public String getCompany() { return company; }
    public void setCompany(String company) { this.company = company; }
    public String getWebsite() { return website; }
    public void setWebsite(String website) { this.website = website; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public List<String> getSkills() { return skills; }
    public void setSkills(List<String> skills) { this.skills = skills; }
    public String getBio() { return bio; }
    public void setBio(String bio) { this.bio = bio; }
    public String getMobile() { return mobile; }
    public void setMobile(String mobile) { this.mobile = mobile; }
    public String getGithubusername() { return githubusername; }
    public void setGithubusername(String githubusername) { this.githubusername = githubusername; }
    public Map<String, String> getSocial() { return social; }
    public void setSocial(Map<String, String> social) { this.social = social; }
    public List<Map<String, Object>> getExperience() { return experience; }
    public void setExperience(List<Map<String, Object>> experience) { this.experience = experience; }
    public List<Map<String, Object>> getEducation() { return education; }
    public void setEducation(List<Map<String, Object>> education) { this.education = education; }
    public Instant getDate() { return date; }
    public void setDate(Instant date) { this.date = date; }
}
