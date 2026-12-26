package com.stockview.profile;

import com.stockview.user.UserDocument;
import com.stockview.user.UserRepository;
import com.stockview.user.UserResponse;
import jakarta.validation.constraints.Pattern;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

@RestController
@Validated
@RequestMapping("/api/profile")
public class ProfileController {
    private static final Set<String> PROFILE_FIELDS = Set.of(
            "company", "website", "location", "bio", "mobile", "status",
            "githubusername", "skills", "youtube", "facebook", "twitter",
            "instagram", "linkedin");
    private static final Set<String> EXPERIENCE_FIELDS = Set.of(
            "title", "company", "location", "from", "to", "current", "description");
    private static final Set<String> EDUCATION_FIELDS = Set.of(
            "school", "degree", "fieldofstudy", "from", "to", "current", "description");

    private final ProfileRepository profileRepository;
    private final UserRepository userRepository;
    private final RestClient restClient;

    public ProfileController(
            ProfileRepository profileRepository,
            UserRepository userRepository,
            RestClient restClient) {
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
        this.restClient = restClient;
    }

    @GetMapping("/me")
    public Map<String, Object> currentProfile(Authentication authentication) {
        String userId = userId(authentication);
        return profileRepository.findByUser(userId)
                .map(profile -> profileView(profile, userRepository.findById(userId).orElse(null)))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "There is no profile data for this user"));
    }

    @PostMapping
    public Map<String, Object> saveProfile(
            Authentication authentication,
            @RequestBody Map<String, Object> body) {
        rejectUnknown(body, PROFILE_FIELDS);
        String status = text(body.get("status"));
        List<String> skills = skillList(body.get("skills"));
        if (status == null || skills.isEmpty()) {
            throw badRequest("Status and skills are required");
        }
        String userId = userId(authentication);
        var profile = profileRepository.findByUser(userId).orElseGet(ProfileDocument::new);
        profile.setUser(userId);
        profile.setStatus(status);
        profile.setSkills(skills);
        profile.setCompany(text(body.get("company")));
        profile.setWebsite(text(body.get("website")));
        profile.setLocation(text(body.get("location")));
        profile.setBio(text(body.get("bio")));
        profile.setMobile(text(body.get("mobile")));
        profile.setGithubusername(text(body.get("githubusername")));
        Map<String, String> social = new LinkedHashMap<>();
        for (String field : List.of("youtube", "facebook", "twitter", "instagram", "linkedin")) {
            String value = text(body.get(field));
            if (value != null) {
                social.put(field, value);
            }
        }
        profile.setSocial(social);
        return profileView(profileRepository.save(profile),
                userRepository.findById(userId).orElse(null));
    }

    @GetMapping
    public List<Map<String, Object>> allProfiles() {
        return profileRepository.findAll().stream()
                .map(profile -> profileView(
                        profile, userRepository.findById(profile.getUser()).orElse(null)))
                .toList();
    }

    @GetMapping("/popularUser")
    public List<Map<String, Object>> popularProfiles(Authentication authentication) {
        return profileRepository.findByUserNot(userId(authentication)).stream()
                .map(profile -> profileView(
                        profile, userRepository.findById(profile.getUser()).orElse(null)))
                .toList();
    }

    @GetMapping("/getprofile/{id}")
    public List<Map<String, Object>> profileById(@PathVariable String id) {
        return profileRepository.findById(id)
                .map(profile -> List.of(profileView(
                        profile, userRepository.findById(profile.getUser()).orElse(null))))
                .orElse(List.of());
    }

    @GetMapping("/user/{userId}")
    public Map<String, Object> profileByUser(@PathVariable String userId) {
        return profileRepository.findByUser(userId)
                .map(profile -> profileView(profile, userRepository.findById(userId).orElse(null)))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "There is no profile for this user"));
    }

    @GetMapping("/users")
    public List<UserResponse> users() {
        return userRepository.findAll().stream().map(UserResponse::from).toList();
    }

    @GetMapping("/github/{username}")
    public Object githubRepos(
            @PathVariable @Pattern(regexp = "^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$")
            String username) {
        try {
            return restClient.get()
                    .uri("https://api.github.com/users/{username}/repos?per_page=100&sort=updated",
                            username)
                    .header("Accept", "application/vnd.github+json")
                    .retrieve()
                    .body(Object.class);
        } catch (org.springframework.web.client.RestClientResponseException exception) {
            if (exception.getStatusCode().value() == 404) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "GitHub user not found");
            }
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "GitHub is unavailable");
        } catch (org.springframework.web.client.ResourceAccessException exception) {
            throw new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT, "GitHub is unavailable");
        }
    }

    @PutMapping("/experience")
    public Map<String, Object> addExperience(
            Authentication authentication,
            @RequestBody Map<String, Object> body) {
        return addEntry(authentication, body, EXPERIENCE_FIELDS,
                List.of("title", "company", "from"), true);
    }

    @PutMapping("/education")
    public Map<String, Object> addEducation(
            Authentication authentication,
            @RequestBody Map<String, Object> body) {
        return addEntry(authentication, body, EDUCATION_FIELDS,
                List.of("school", "degree", "fieldofstudy", "from"), false);
    }

    @DeleteMapping("/experience/{entryId}")
    public Map<String, Object> deleteExperience(
            Authentication authentication, @PathVariable String entryId) {
        return deleteEntry(authentication, entryId, true);
    }

    @DeleteMapping("/education/{entryId}")
    public Map<String, Object> deleteEducation(
            Authentication authentication, @PathVariable String entryId) {
        return deleteEntry(authentication, entryId, false);
    }

    @DeleteMapping("/me")
    public Map<String, String> deleteAccount(Authentication authentication) {
        String userId = userId(authentication);
        profileRepository.deleteByUser(userId);
        userRepository.deleteById(userId);
        return Map.of("msg", "User deleted");
    }

    @DeleteMapping("/users/{userId}")
    public Map<String, String> deleteUser(
            Authentication authentication, @PathVariable String userId) {
        if (!userId(authentication).equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not authorized");
        }
        profileRepository.deleteByUser(userId);
        userRepository.deleteById(userId);
        return Map.of("msg", "User deleted");
    }

    private Map<String, Object> addEntry(
            Authentication authentication,
            Map<String, Object> body,
            Set<String> allowedFields,
            List<String> requiredFields,
            boolean experience) {
        rejectUnknown(body, allowedFields);
        if (requiredFields.stream().anyMatch(field -> text(body.get(field)) == null)) {
            throw badRequest("Required profile fields are missing");
        }
        String userId = userId(authentication);
        var profile = profileRepository.findByUser(userId)
                .orElseThrow(() -> badRequest("Create a profile before adding entries"));
        Map<String, Object> entry = new LinkedHashMap<>();
        entry.putAll(body);
        entry.put("id", UUID.randomUUID().toString());
        List<Map<String, Object>> entries = experience
                ? profile.getExperience() : profile.getEducation();
        entries.add(0, entry);
        return profileView(profileRepository.save(profile),
                userRepository.findById(userId).orElse(null));
    }

    private Map<String, Object> deleteEntry(
            Authentication authentication, String entryId, boolean experience) {
        String userId = userId(authentication);
        var profile = profileRepository.findByUser(userId)
                .orElseThrow(() -> badRequest("Profile not found"));
        List<Map<String, Object>> entries = experience
                ? profile.getExperience() : profile.getEducation();
        boolean removed = entries.removeIf(entry -> entryId.equals(entry.get("id")));
        if (!removed) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile entry not found");
        }
        return profileView(profileRepository.save(profile),
                userRepository.findById(userId).orElse(null));
    }

    private Map<String, Object> profileView(ProfileDocument profile, UserDocument user) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("_id", profile.getId());
        result.put("user", user == null
                ? profile.getUser()
                : Map.of("username", user.getUsername(), "avatar", user.getAvatar(), "_id", user.getId()));
        result.put("company", profile.getCompany());
        result.put("website", profile.getWebsite());
        result.put("location", profile.getLocation());
        result.put("status", profile.getStatus());
        result.put("skills", profile.getSkills());
        result.put("bio", profile.getBio());
        result.put("mobile", profile.getMobile());
        result.put("githubusername", profile.getGithubusername());
        result.put("social", profile.getSocial());
        result.put("experience", profile.getExperience());
        result.put("education", profile.getEducation());
        result.put("date", profile.getDate());
        result.values().removeIf(value -> value == null);
        return result;
    }

    private void rejectUnknown(Map<String, Object> values, Set<String> allowed) {
        if (values == null) {
            throw badRequest("Request body is required");
        }
        if (!allowed.containsAll(values.keySet())) {
            throw badRequest("Request contains unsupported fields");
        }
    }

    private List<String> skillList(Object skills) {
        if (skills instanceof String skillString) {
            return java.util.Arrays.stream(skillString.split(","))
                    .map(String::trim).filter(value -> !value.isEmpty()).toList();
        }
        if (skills instanceof List<?> values) {
            return values.stream().filter(String.class::isInstance).map(String.class::cast)
                    .map(String::trim).filter(value -> !value.isEmpty()).toList();
        }
        return new ArrayList<>();
    }

    private String text(Object value) {
        if (!(value instanceof String string) || string.isBlank()) {
            return null;
        }
        return string.trim();
    }

    private String userId(Authentication authentication) {
        return (String) authentication.getPrincipal();
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
